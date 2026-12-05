import re
import time
import uuid
from datetime import datetime, timedelta, timezone

from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from .auth import active_user_count, create_token, require_auth
from .db import get_db
from .stats import APP_STARTED_AT, fake_uptime, format_uptime, real_market, simulated_market

api = Blueprint("api", __name__)

SITE_DEFAULTS = {
    "site_name": "GREYMARKET",
    "site_logo": "",
    "site_tagline": "est. 2019",
    "footer_text": "Mock interface — no real transactions.",
    "stats_mode": "simulated",
    "uptime_mode": "real",
    "fake_uptime_hours": "0",
    "accent_color": "#d98a2e",
}


def rows(items): return [dict(item) for item in items]
def body(): return request.get_json(silent=True) or {}


def listing_contract(item):
    """Field names deliberately mirror src/lib/mock-data.ts in the frontend."""
    data = dict(item)
    db = get_db()
    images = rows(db.execute("SELECT url,sort_order,is_primary FROM listing_images WHERE listing_id=? ORDER BY is_primary DESC,sort_order,id", (data["id"],)))
    return {
        "id": data["id"], "title": data["title"], "cat": data.get("category_slug"), "category_id": data.get("category_id"), "sub": "",
        "vendor": data["vendor"], "price": data["price_usd"], "stock": data["stock"],
        "sold": data.get("sales", 0), "from": data.get("ships_from", "Worldwide"), "to": data.get("ships_to", "Worldwide"),
        "escrow": bool(data.get("escrow", 1)), "fe": bool(data.get("finalize_early", 0)),
        "posted": data["created_at"][:10],
        "refundPolicy": data.get("refund_policy", ""), "digitalDelivery": data.get("digital_delivery", ""),
        "rating": data.get("rating", 0), "desc": data["description"],
        "images": images,
        "vendorProfile": {
            "level": data.get("vendor_level") or 0, "rating": data.get("rating") or 0,
            "sales": data.get("vendor_sales") or 0, "joined": data.get("vendor_joined") or "",
            "online": bool(data.get("vendor_online")), "lastSeen": data.get("vendor_last_seen") or "",
            "desc": data.get("vendor_description") or "", "pgp": data.get("vendor_pgp") or "",
            "shipsFrom": data.get("ships_from") or "Worldwide",
        },
    }


def audit(action, target):
    db = get_db()
    db.execute("INSERT INTO audit_log(admin_id,action,target,ip_hash) VALUES (?,?,?,?)", (g.user["id"], action, target, "local-development"))


@api.post("/auth/register")
def register():
    data = body(); username = str(data.get("username", "")).strip(); password = str(data.get("password", ""))
    if len(username) < 3 or len(username) > 40 or len(password) < 4:
        return jsonify(error="username must be 3-40 chars and password at least 4 chars"), 400
    db = get_db()
    try:
        cursor = db.execute("INSERT INTO users (username,password_hash) VALUES (?,?)", (username, generate_password_hash(password)))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'BTC', 0, ?)", (cursor.lastrowid, "btc_demo_" + uuid.uuid4().hex))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'XMR', 0, ?)", (cursor.lastrowid, "xmr_demo_" + uuid.uuid4().hex))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'USDT', 0, ?)", (cursor.lastrowid, "usdt_demo_" + uuid.uuid4().hex))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'TRX', 0, ?)", (cursor.lastrowid, "trx_demo_" + uuid.uuid4().hex))
        db.commit()
    except Exception:
        return jsonify(error="username is unavailable"), 409
    user = db.execute("SELECT id,username,role,created_at FROM users WHERE id=?", (cursor.lastrowid,)).fetchone()
    return jsonify(token=create_token(user), user=dict(user)), 201


@api.post("/auth/login")
def login():
    data = body(); user = get_db().execute("SELECT * FROM users WHERE username=?", (str(data.get("username", "")).strip(),)).fetchone()
    if user is None or not check_password_hash(user["password_hash"], str(data.get("password", ""))):
        return jsonify(error="invalid credentials"), 401
    return jsonify(token=create_token(user), user={k: user[k] for k in ("id", "username", "role", "created_at")})


@api.get("/auth/me")
@require_auth()
def me(): return jsonify(user=dict(g.user))


@api.get("/categories")
def categories():
    db = get_db()
    result = []
    for category in db.execute("SELECT id,slug,name FROM categories WHERE enabled=1 ORDER BY sort_order,name"):
        count = db.execute("SELECT COUNT(*) FROM listings WHERE category_id=? AND status='active'", (category["id"],)).fetchone()[0]
        result.append({"slug": category["slug"], "name": category["name"], "count": count, "subs": []})
    return jsonify(result)


@api.get("/stats")
def market_stats():
    db = get_db()

    def count(sql, params=()):
        return db.execute(sql, params).fetchone()[0]

    def setting(key, default=None):
        row = db.execute("SELECT value FROM site_settings WHERE key=?", (key,)).fetchone()
        if row and row["value"] not in (None, ""):
            return row["value"]
        return SITE_DEFAULTS.get(key, default)

    mode = setting("stats_mode")
    if mode not in ("real", "simulated"):
        mode = SITE_DEFAULTS["stats_mode"]

    real_orders = count("SELECT COUNT(*) FROM orders WHERE created_at >= datetime('now','-1 day')")
    real = {
        "users": count("SELECT COUNT(*) FROM users"),
        "users_online": active_user_count(),
        "active_listings": count("SELECT COUNT(*) FROM listings WHERE status='active'"),
        "vendors": count("SELECT COUNT(*) FROM users WHERE role='vendor'"),
        "online_vendors": count("SELECT COUNT(*) FROM vendor_profiles WHERE online=1"),
        "orders_24h": real_orders,
        "uptime": format_uptime(time.time() - APP_STARTED_AT),
        "uptime_mode": setting("uptime_mode", "real"),
    }

    if mode == "simulated":
        # Persist a monotonic order anchor/base so the 24h counter only ever
        # grows, one order at a time, and survives process restarts.
        anchor_row = db.execute("SELECT value FROM site_settings WHERE key='fake_orders_anchor'").fetchone()
        base_row = db.execute("SELECT value FROM site_settings WHERE key='fake_orders_base'").fetchone()
        anchor = anchor_row["value"] if anchor_row else None
        base_value = base_row["value"] if base_row else None
        current_base = int(base_value) if base_value is not None else 0
        # The stored floor only ever moves up, so the 24h counter can never
        # drop below the real order count or fall backwards.
        if base_value is None or current_base < real_orders:
            base_value = str(max(3, real_orders, current_base))
            db.execute(
                "INSERT INTO site_settings(key,value) VALUES ('fake_orders_base',?) "
                "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                (base_value,),
            )
            db.commit()
        payload = simulated_market(real, orders_anchor=anchor, orders_base=int(base_value))
    else:
        payload = real_market(real)

    # Uptime is selectable independently of the market-data mode.
    if setting("uptime_mode", "real") == "fake":
        payload["uptime"] = fake_uptime(setting("fake_uptime_hours", "0"), setting("fake_uptime_set_at", None))
        payload["uptime_mode"] = "fake"
    else:
        payload["uptime"] = real["uptime"]
        payload["uptime_mode"] = "real"
    return jsonify(payload)


@api.get("/payment-addresses")
def payment_addresses():
    return jsonify(rows(get_db().execute(
        "SELECT id,coin,network,address,label,enabled FROM payment_addresses WHERE enabled=1 ORDER BY coin,network,id"
    )))


@api.get("/listings")
def listings():
    db = get_db(); category = request.args.get("category"); query = request.args.get("q", "").strip()
    vendor = request.args.get("vendor", "").strip()
    sql = """SELECT l.*, c.slug AS category_slug,c.name AS category_name,u.username AS vendor,
             COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.listing_id=l.id),0) AS sales,
             vp.rating,vp.ships_from,vp.level AS vendor_level,vp.sales AS vendor_sales,vp.joined AS vendor_joined,
             vp.online AS vendor_online,vp.last_seen AS vendor_last_seen,vp.description AS vendor_description,vp.pgp_key AS vendor_pgp
             FROM listings l JOIN users u ON u.id=l.vendor_id
             LEFT JOIN categories c ON c.id=l.category_id LEFT JOIN vendor_profiles vp ON vp.user_id=u.id WHERE l.status='active'"""
    params = []
    if category: sql += " AND c.slug=?"; params.append(category)
    if vendor: sql += " AND u.username=?"; params.append(vendor)
    if query:
        needle = f"%{query}%"
        sql += " AND (l.title LIKE ? OR l.description LIKE ? OR c.name LIKE ? OR c.slug LIKE ?)"; params += [needle,needle,needle,needle]
        escaped = query.lower().replace("'", "''")
        sql += " ORDER BY CASE WHEN LOWER(l.title) LIKE '%" + escaped + "%' THEN 0 WHEN LOWER(c.name) LIKE '%" + escaped + "%' THEN 1 WHEN LOWER(l.description) LIKE '%" + escaped + "%' THEN 2 ELSE 3 END, l.created_at DESC"
    else:
        sql += " ORDER BY l.created_at DESC"
    return jsonify([listing_contract(item) for item in db.execute(sql, params)])


@api.get("/listings/<listing_id>")
def listing(listing_id):
    item = get_db().execute("""SELECT l.*,c.slug AS category_slug,c.name AS category_name,u.username AS vendor,vp.rating,vp.ships_from,
        COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.listing_id=l.id),0) AS sales,
        vp.level AS vendor_level,vp.sales AS vendor_sales,vp.joined AS vendor_joined,vp.online AS vendor_online,
        vp.last_seen AS vendor_last_seen,vp.description AS vendor_description,vp.pgp_key AS vendor_pgp
        FROM listings l JOIN users u ON u.id=l.vendor_id LEFT JOIN categories c ON c.id=l.category_id LEFT JOIN vendor_profiles vp ON vp.user_id=u.id
        WHERE l.id=? AND l.status='active'""", (listing_id,)).fetchone()
    return (jsonify(listing_contract(item)), 200) if item else (jsonify(error="listing not found"), 404)


@api.get("/listings/<listing_id>/reviews")
def listing_reviews(listing_id):
    db = get_db()
    item = db.execute("SELECT id FROM listings WHERE id=? AND status='active'", (listing_id,)).fetchone()
    if not item:
        return jsonify(error="listing not found"), 404
    return jsonify(rows(db.execute("""SELECT r.id,r.listing_id,r.buyer_name AS buyer,r.rating,r.comment,r.created_at
        FROM reviews r WHERE r.listing_id=? ORDER BY r.created_at DESC, r.id DESC LIMIT 100""", (listing_id,))))


@api.get("/reviews")
def reviews():
    db = get_db()
    listing_id = request.args.get("listing", "").strip()
    vendor = request.args.get("vendor", "").strip()
    sql = """SELECT r.id,r.listing_id,l.title AS item,r.buyer_name AS buyer,r.rating,r.comment,r.created_at
        FROM reviews r JOIN listings l ON l.id=r.listing_id JOIN users u ON u.id=l.vendor_id
        WHERE l.status='active'"""
    params = []
    if listing_id:
        sql += " AND r.listing_id=?"; params.append(listing_id)
    if vendor:
        sql += " AND u.username=?"; params.append(vendor)
    sql += " ORDER BY r.created_at DESC, r.id DESC LIMIT 200"
    return jsonify(rows(db.execute(sql, params)))


@api.get("/vendors")
def vendors():
    return jsonify(rows(get_db().execute("""SELECT u.username AS name,vp.level,vp.rating,vp.sales,vp.trust,vp.joined,vp.last_seen AS lastSeen,
        vp.online,vp.ships_from AS shipsFrom,vp.description AS desc,vp.pgp_key AS pgp FROM vendor_profiles vp JOIN users u ON u.id=vp.user_id ORDER BY vp.sales DESC""")))


@api.get("/vendors/<name>")
def vendor(name):
    item = get_db().execute("""SELECT u.username AS name,vp.level,vp.rating,vp.sales,vp.trust,vp.joined,vp.last_seen AS lastSeen,
        vp.online,vp.ships_from AS shipsFrom,vp.description AS desc,vp.pgp_key AS pgp FROM vendor_profiles vp JOIN users u ON u.id=vp.user_id WHERE u.username=?""", (name,)).fetchone()
    return (jsonify(dict(item)), 200) if item else (jsonify(error="vendor not found"), 404)


@api.get("/content/<slug>")
def content_page(slug):
    page = get_db().execute("SELECT slug,title,content,updated_at FROM content_pages WHERE slug=?", (slug,)).fetchone()
    return (jsonify(dict(page)), 200) if page else (jsonify(error="page not found"), 404)


@api.get("/cart")
@require_auth()
def cart():
    return jsonify(rows(get_db().execute("""SELECT c.listing_id,c.quantity,l.title,l.price_usd,l.stock FROM carts c
        JOIN listings l ON l.id=c.listing_id WHERE c.user_id=?""", (g.user["id"],))))


@api.put("/cart/<listing_id>")
@require_auth()
def put_cart(listing_id):
    quantity = body().get("quantity", 1)
    if not isinstance(quantity, int) or quantity < 1: return jsonify(error="quantity must be a positive integer"), 400
    db = get_db(); item = db.execute("SELECT stock,status FROM listings WHERE id=?", (listing_id,)).fetchone()
    if not item or item["status"] != "active": return jsonify(error="listing not found"), 404
    if quantity > item["stock"]: return jsonify(error="insufficient stock"), 409
    db.execute("INSERT INTO carts(user_id,listing_id,quantity) VALUES (?,?,?) ON CONFLICT(user_id,listing_id) DO UPDATE SET quantity=excluded.quantity", (g.user["id"], listing_id, quantity)); db.commit()
    return "", 204


@api.delete("/cart/<listing_id>")
@require_auth()
def delete_cart(listing_id):
    db = get_db(); db.execute("DELETE FROM carts WHERE user_id=? AND listing_id=?", (g.user["id"], listing_id)); db.commit(); return "", 204


@api.post("/orders")
@require_auth("buyer", "vendor", "admin")
def checkout():
    db = get_db(); items = db.execute("""SELECT c.listing_id,c.quantity,l.title,l.price_usd,l.stock FROM carts c JOIN listings l ON l.id=c.listing_id WHERE c.user_id=?""", (g.user["id"],)).fetchall()
    if not items: return jsonify(error="cart is empty"), 400
    if any(i["quantity"] > i["stock"] for i in items): return jsonify(error="one or more items are out of stock"), 409
    total = sum(i["quantity"] * i["price_usd"] for i in items); order_id = "ORD-" + uuid.uuid4().hex[:10].upper()
    db.execute("INSERT INTO orders(id,buyer_id,total_usd) VALUES (?,?,?)", (order_id, g.user["id"], total))
    for i in items:
        db.execute("INSERT INTO order_items VALUES (?,?,?,?,?)", (order_id, i["listing_id"], i["title"], i["quantity"], i["price_usd"]))
        db.execute("UPDATE listings SET stock=stock-? WHERE id=?", (i["quantity"], i["listing_id"]))
    db.execute("DELETE FROM carts WHERE user_id=?", (g.user["id"],)); db.commit()
    return jsonify(id=order_id, status="awaiting_payment_confirmation", total_usd=total, notification="Payment submitted. Waiting for payment confirmation.", confirmed=False), 201


@api.get("/orders")
@require_auth()
def orders():
    db = get_db()
    result = rows(db.execute("SELECT id,status,total_usd,created_at FROM orders WHERE buyer_id=? ORDER BY created_at DESC", (g.user["id"],)))
    for order in result:
        order["items"] = rows(db.execute("SELECT listing_id,title,quantity,unit_price FROM order_items WHERE order_id=?", (order["id"],)))
        order["vendor"] = db.execute("""SELECT u.username FROM order_items oi JOIN listings l ON l.id=oi.listing_id JOIN users u ON u.id=l.vendor_id
            WHERE oi.order_id=? GROUP BY u.username ORDER BY COUNT(*) DESC LIMIT 1""", (order["id"],)).fetchone()
        order["vendor"] = order["vendor"][0] if order["vendor"] else None
    return jsonify(result)


@api.get("/orders/<order_id>")
@require_auth()
def order_detail(order_id):
    db = get_db(); order = db.execute("SELECT id,status,total_usd,created_at FROM orders WHERE id=? AND buyer_id=?", (order_id, g.user["id"])).fetchone()
    if not order: return jsonify(error="order not found"), 404
    result = dict(order); result["items"] = rows(db.execute("SELECT listing_id,title,quantity,unit_price FROM order_items WHERE order_id=?", (order_id,)))
    return jsonify(result)


@api.patch("/orders/<order_id>")
@require_auth()
def update_order(order_id):
    status = body().get("status")
    allowed = {"finalized", "disputed", "cancelled"}
    if status not in allowed: return jsonify(error="invalid order status"), 400
    db = get_db(); order = db.execute("SELECT status FROM orders WHERE id=? AND buyer_id=?", (order_id,g.user["id"])).fetchone()
    if not order: return jsonify(error="order not found"), 404
    if order["status"] not in ("awaiting_payment", "in_escrow", "shipped"): return jsonify(error="order cannot be changed in its current state"), 409
    db.execute("UPDATE orders SET status=? WHERE id=?", (status,order_id)); db.commit(); return "", 204


@api.get("/wallet")
@require_auth()
def wallet():
    db = get_db()
    return jsonify(balances=rows(db.execute("SELECT coin,available,deposit_address FROM wallets WHERE user_id=? ORDER BY coin", (g.user["id"],))), transactions=rows(db.execute("SELECT id,type,coin,amount,status,confirmations,destination,created_at FROM transactions WHERE user_id=? ORDER BY created_at DESC", (g.user["id"],))))


@api.post("/wallet/withdrawals")
@require_auth()
def withdrawal():
    data = body(); coin = data.get("coin"); destination = str(data.get("destination", "")).strip()
    try: amount = float(data.get("amount"))
    except (TypeError, ValueError): return jsonify(error="amount is invalid"), 400
    if coin not in ("BTC", "XMR", "USDT", "TRX") or amount <= 0 or len(destination) < 12: return jsonify(error="coin, positive amount and destination are required"), 400
    db = get_db(); balance = db.execute("SELECT available FROM wallets WHERE user_id=? AND coin=?", (g.user["id"], coin)).fetchone()
    if not balance or amount > balance["available"]: return jsonify(error="insufficient balance"), 409
    tx_id = "WD-" + uuid.uuid4().hex[:12].upper(); db.execute("UPDATE wallets SET available=available-? WHERE user_id=? AND coin=?", (amount,g.user["id"],coin)); db.execute("INSERT INTO transactions(id,user_id,type,coin,amount,status,destination) VALUES (?,?,'withdrawal',?,?,'pending',?)", (tx_id,g.user["id"],coin,-amount,destination)); db.commit()
    return jsonify(id=tx_id,status="pending"), 201


@api.get("/messages")
@require_auth()
def conversations():
    db = get_db()
    return jsonify(rows(db.execute("""SELECT c.id,c.subject,c.created_at, CASE WHEN c.user_a=? THEN b.username ELSE a.username END AS with_user,
      (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_id!=? AND m.read_at IS NULL) AS unread
      FROM conversations c JOIN users a ON a.id=c.user_a JOIN users b ON b.id=c.user_b WHERE c.user_a=? OR c.user_b=? ORDER BY c.created_at DESC""", (g.user["id"],g.user["id"],g.user["id"],g.user["id"]))))


@api.post("/messages")
@require_auth()
def start_conversation():
    data = body(); recipient = str(data.get("recipient", "")).strip()
    subject = str(data.get("subject", "")).strip() or "New conversation"; text = str(data.get("message", "")).strip()
    if not recipient or not text: return jsonify(error="recipient and message are required"), 400
    db = get_db(); target = db.execute("SELECT id FROM users WHERE username=?", (recipient,)).fetchone()
    if not target: return jsonify(error="recipient not found"), 404
    if target["id"] == g.user["id"]: return jsonify(error="cannot message yourself"), 400
    existing = db.execute("SELECT id FROM conversations WHERE (user_a=? AND user_b=?) OR (user_a=? AND user_b=?)",
                          (g.user["id"], target["id"], target["id"], g.user["id"])).fetchone()
    if existing: conversation_id = existing["id"]
    else:
        conversation_id = "C-" + uuid.uuid4().hex[:10].upper()
        db.execute("INSERT INTO conversations(id,user_a,user_b,subject) VALUES (?,?,?,?)", (conversation_id, g.user["id"], target["id"], subject))
    db.execute("INSERT INTO messages(conversation_id,sender_id,body) VALUES (?,?,?)", (conversation_id, g.user["id"], text))
    db.commit(); return jsonify(id=conversation_id), 201


@api.get("/messages/<conversation_id>")
@require_auth()
def message_thread(conversation_id):
    db = get_db(); conversation = db.execute("SELECT * FROM conversations WHERE id=? AND (user_a=? OR user_b=?)", (conversation_id,g.user["id"],g.user["id"])).fetchone()
    if not conversation: return jsonify(error="conversation not found"), 404
    db.execute("UPDATE messages SET read_at=CURRENT_TIMESTAMP WHERE conversation_id=? AND sender_id!=?", (conversation_id,g.user["id"])); db.commit()
    return jsonify(id=conversation["id"],subject=conversation["subject"],messages=rows(db.execute("SELECT m.id,u.username AS sender,m.body,m.created_at FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=? ORDER BY m.id", (conversation_id,))))


@api.post("/messages/<conversation_id>")
@require_auth()
def send_message(conversation_id):
    message = str(body().get("body", "")).strip()
    if not message or len(message) > 10000: return jsonify(error="message must be 1-10000 characters"), 400
    db = get_db(); allowed = db.execute("SELECT 1 FROM conversations WHERE id=? AND (user_a=? OR user_b=?)", (conversation_id,g.user["id"],g.user["id"])).fetchone()
    if not allowed: return jsonify(error="conversation not found"), 404
    db.execute("INSERT INTO messages(conversation_id,sender_id,body) VALUES (?,?,?)", (conversation_id,g.user["id"],message)); db.commit(); return "", 204


@api.get("/vendor/dashboard")
@require_auth("vendor", "admin")
def vendor_dashboard():
    db = get_db(); user_id = g.user["id"]
    listings = rows(db.execute("SELECT id,title,price_usd,stock,status,created_at FROM listings WHERE vendor_id=? ORDER BY created_at DESC", (user_id,)))
    orders = db.execute("""SELECT COUNT(*) FROM order_items oi JOIN listings l ON l.id=oi.listing_id JOIN orders o ON o.id=oi.order_id
      WHERE l.vendor_id=?""", (user_id,)).fetchone()[0]
    revenue = db.execute("""SELECT COALESCE(SUM(oi.quantity*oi.unit_price),0) FROM order_items oi JOIN listings l ON l.id=oi.listing_id
      WHERE l.vendor_id=?""", (user_id,)).fetchone()[0]
    return jsonify(stats={"listings":len(listings),"orders":orders,"revenue_usd":revenue}, listings=listings)


@api.get("/vendor/categories")
@require_auth("vendor", "admin")
def vendor_categories():
    return jsonify(rows(get_db().execute("SELECT id,name,slug FROM categories WHERE enabled=1 ORDER BY sort_order,name")))


@api.get("/tickets")
@require_auth()
def tickets():
    db = get_db(); query = "SELECT id,subject,status,updated_at FROM tickets"; params = []
    if g.user["role"] != "admin": query += " WHERE user_id=?"; params.append(g.user["id"])
    return jsonify(rows(db.execute(query + " ORDER BY updated_at DESC", params)))


@api.post("/tickets")
@require_auth()
def create_ticket():
    data = body(); subject = str(data.get("subject", "")).strip(); message = str(data.get("message", "")).strip()
    if not subject or not message: return jsonify(error="subject and message are required"), 400
    ticket_id = "T-" + uuid.uuid4().hex[:6].upper(); db = get_db(); db.execute("INSERT INTO tickets(id,user_id,subject) VALUES (?,?,?)", (ticket_id,g.user["id"],subject)); db.execute("INSERT INTO ticket_messages(ticket_id,sender_id,body) VALUES (?,?,?)", (ticket_id,g.user["id"],message)); db.commit(); return jsonify(id=ticket_id), 201


@api.get("/tickets/<ticket_id>")
@require_auth()
def ticket_detail(ticket_id):
    db = get_db(); ticket = db.execute("SELECT * FROM tickets WHERE id=?", (ticket_id,)).fetchone()
    if not ticket or (g.user["role"] != "admin" and ticket["user_id"] != g.user["id"]): return jsonify(error="ticket not found"), 404
    return jsonify(id=ticket["id"],subject=ticket["subject"],status=ticket["status"],messages=rows(db.execute("SELECT u.username AS sender,tm.body,tm.created_at FROM ticket_messages tm JOIN users u ON u.id=tm.sender_id WHERE tm.ticket_id=? ORDER BY tm.id", (ticket_id,))))


@api.post("/tickets/<ticket_id>/messages")
@require_auth()
def reply_ticket(ticket_id):
    text = str(body().get("body", "")).strip(); db = get_db(); ticket = db.execute("SELECT user_id FROM tickets WHERE id=?", (ticket_id,)).fetchone()
    if not text: return jsonify(error="message is required"), 400
    if not ticket or (g.user["role"] != "admin" and ticket["user_id"] != g.user["id"]): return jsonify(error="ticket not found"), 404
    db.execute("INSERT INTO ticket_messages(ticket_id,sender_id,body) VALUES (?,?,?)", (ticket_id,g.user["id"],text)); db.execute("UPDATE tickets SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", ("Answered" if g.user["role"] == "admin" else "Open",ticket_id)); db.commit(); return "", 204


@api.post("/admin/listings")
@require_auth("admin", "vendor")
def create_listing():
    data = body(); required = ("title", "category_id", "price_usd", "stock")
    if any(key not in data for key in required): return jsonify(error="title, category_id, price_usd and stock are required"), 400
    try: price = float(data["price_usd"]); stock = int(data["stock"])
    except (TypeError, ValueError): return jsonify(error="price_usd and stock are invalid"), 400
    if price < 0 or stock < 0: return jsonify(error="price_usd and stock cannot be negative"), 400
    db = get_db()
    category = db.execute("SELECT id FROM categories WHERE id=? AND enabled=1", (data["category_id"],)).fetchone()
    if not category:
        return jsonify(error="category not found or disabled"), 400
    listing_id = "L" + uuid.uuid4().hex[:8].upper()
    db.execute("""INSERT INTO listings(id,title,description,category_id,vendor_id,price_usd,stock,status,ships_from,ships_to,escrow,finalize_early,refund_policy,digital_delivery)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
      listing_id, str(data["title"]).strip(), str(data.get("description", "")), data["category_id"], g.user["id"], price, stock,
      "pending" if g.user["role"] == "vendor" else "active", str(data.get("ships_from","Worldwide")), str(data.get("ships_to","Worldwide")),
      int(bool(data.get("escrow",True))), int(bool(data.get("finalize_early",False))), str(data.get("refund_policy","")), str(data.get("digital_delivery",""))))
    image_urls = [str(url).strip() for url in data.get("images",[]) if str(url).strip()] if isinstance(data.get("images",[]),list) else []
    for index,url in enumerate(image_urls): db.execute("INSERT INTO listing_images(listing_id,url,sort_order,is_primary) VALUES (?,?,?,?)", (listing_id,url,index,index==0))
    db.commit()
    if g.user["role"] == "admin": audit("create_listing", listing_id)
    return jsonify(id=listing_id), 201


@api.patch("/admin/listings/<listing_id>")
@require_auth("admin", "vendor")
def update_listing(listing_id):
    data = body(); allowed = {"title", "description", "category_id", "price_usd", "stock", "status", "ships_from", "ships_to", "escrow", "finalize_early", "refund_policy", "digital_delivery"}
    changes = {k: v for k, v in data.items() if k in allowed}
    if not changes: return jsonify(error="no editable fields supplied"), 400
    db = get_db(); record = db.execute("SELECT vendor_id FROM listings WHERE id=?", (listing_id,)).fetchone()
    if not record: return jsonify(error="listing not found"), 404
    if g.user["role"] != "admin" and record["vendor_id"] != g.user["id"]: return jsonify(error="insufficient permissions"), 403
    if g.user["role"] != "admin": changes.pop("status", None)
    if "category_id" in changes:
        category = db.execute("SELECT id FROM categories WHERE id=? AND enabled=1", (changes["category_id"],)).fetchone()
        if not category: return jsonify(error="category not found or disabled"), 400
    set_sql = ", ".join(f"{key}=?" for key in changes)
    db.execute(f"UPDATE listings SET {set_sql} WHERE id=?", [*changes.values(), listing_id])
    if "images" in data:
        image_urls = [str(url).strip() for url in data.get("images",[]) if str(url).strip()] if isinstance(data.get("images",[]),list) else []
        db.execute("DELETE FROM listing_images WHERE listing_id=?", (listing_id,))
        for index,url in enumerate(image_urls): db.execute("INSERT INTO listing_images(listing_id,url,sort_order,is_primary) VALUES (?,?,?,?)", (listing_id,url,index,index==0))
    if g.user["role"] == "admin": audit("update_listing", listing_id)
    db.commit(); return "", 204


@api.put("/admin/content/<slug>")
@require_auth("admin")
def update_content(slug):
    data = body(); title = str(data.get("title", "")).strip(); content = str(data.get("content", ""))
    if not title or not content: return jsonify(error="title and content are required"), 400
    db = get_db(); db.execute("INSERT INTO content_pages(slug,title,content,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(slug) DO UPDATE SET title=excluded.title,content=excluded.content,updated_at=CURRENT_TIMESTAMP", (slug,title,content)); audit("update_content", slug); db.commit()
    return "", 204


@api.get("/admin/overview")
@require_auth("admin")
def admin_overview():
    db = get_db()
    def count(table, where=""):
        return db.execute(f"SELECT COUNT(*) FROM {table} {where}").fetchone()[0]
    days = {"7d": 7, "30d": 30, "90d": 90}.get(request.args.get("range", ""), 14)
    start = (datetime.now(timezone.utc) - timedelta(days=days - 1)).strftime("%Y-%m-%d 00:00:00")
    window = " AND created_at >= ?"
    paid_filter = "status NOT IN ('cancelled','disputed','failed')"
    revenue = db.execute("SELECT COALESCE(SUM(total_usd),0) FROM orders WHERE 1=1" + window, (start,)).fetchone()[0]
    paid_revenue = db.execute("SELECT COALESCE(SUM(total_usd),0) FROM orders WHERE " + paid_filter + window, (start,)).fetchone()[0]
    order_count = db.execute("SELECT COUNT(*) FROM orders WHERE 1=1" + window, (start,)).fetchone()[0]
    avg_order = db.execute("SELECT COALESCE(AVG(total_usd),0) FROM orders WHERE " + paid_filter + window, (start,)).fetchone()[0]
    top_sellers = rows(db.execute("""SELECT l.id,l.title,COALESCE(SUM(oi.quantity),0) AS sold,COALESCE(SUM(oi.quantity*oi.unit_price),0) AS revenue
      FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN listings l ON l.id=oi.listing_id
      WHERE o.status NOT IN ('cancelled','disputed','failed') AND o.created_at >= ?
      GROUP BY l.id,l.title ORDER BY revenue DESC,sold DESC LIMIT 5""", (start,)))
    raw_revenue = {row["date"]: float(row["revenue"]) for row in db.execute(
        "SELECT substr(created_at,1,10) AS date,COALESCE(SUM(total_usd),0) AS revenue FROM orders WHERE " + paid_filter + window + " GROUP BY substr(created_at,1,10)", (start,))}
    today = datetime.now(timezone.utc).date()
    recent_revenue = [
        {"date": day, "revenue": round(raw_revenue.get(day, 0.0), 2)}
        for day in ((today - timedelta(days=offset)).isoformat() for offset in range(days - 1, -1, -1))
    ]
    return jsonify(
        users=count("users"), listings=count("listings"), active_listings=count("listings", "WHERE status='active'"),
        pending_listings=count("listings", "WHERE status='pending'"), orders=count("orders"),
        pending_orders=count("orders", "WHERE status='awaiting_payment_confirmation'"),
        tickets=count("tickets", "WHERE status!='Closed'"), transactions=count("transactions", "WHERE status='pending'"),
        revenue_usd=revenue, paid_revenue_usd=paid_revenue, order_count=order_count,
        avg_order_usd=round(avg_order, 2), range_days=days,
        top_sellers=top_sellers, recent_revenue=recent_revenue,
    )


@api.get("/admin/orders")
@require_auth("admin")
def admin_orders():
    db = get_db()
    result = rows(db.execute("""SELECT o.id,o.status,o.total_usd,o.created_at,u.username AS buyer
        FROM orders o JOIN users u ON u.id=o.buyer_id ORDER BY o.created_at DESC"""))
    for order in result:
        order["items"] = rows(db.execute("SELECT listing_id,title,quantity,unit_price FROM order_items WHERE order_id=?", (order["id"],)))
    return jsonify(result)


@api.get("/admin/listings")
@require_auth("admin")
def admin_listings():
    db = get_db()
    return jsonify(rows(db.execute("""SELECT l.id,l.title,l.description,l.category_id,l.vendor_id,l.price_usd,l.stock,l.status,l.created_at,
        c.name AS category,u.username AS vendor FROM listings l LEFT JOIN categories c ON c.id=l.category_id
        JOIN users u ON u.id=l.vendor_id ORDER BY l.created_at DESC""")))


@api.get("/admin/listings/<listing_id>")
@require_auth("admin")
def admin_listing_detail(listing_id):
    item = get_db().execute("""SELECT l.*,c.slug AS category_slug,c.name AS category_name,u.username AS vendor,vp.rating,vp.ships_from,
        COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.listing_id=l.id),0) AS sales,
        vp.level AS vendor_level,vp.sales AS vendor_sales,vp.joined AS vendor_joined,vp.online AS vendor_online,
        vp.last_seen AS vendor_last_seen,vp.description AS vendor_description,vp.pgp_key AS vendor_pgp
        FROM listings l JOIN users u ON u.id=l.vendor_id LEFT JOIN categories c ON c.id=l.category_id LEFT JOIN vendor_profiles vp ON vp.user_id=u.id
        WHERE l.id=?""", (listing_id,)).fetchone()
    return (jsonify(listing_contract(item)), 200) if item else (jsonify(error="listing not found"), 404)


@api.get("/admin/listings/<listing_id>/reviews")
@require_auth("admin")
def admin_listing_reviews(listing_id):
    db = get_db()
    if not db.execute("SELECT 1 FROM listings WHERE id=?", (listing_id,)).fetchone():
        return jsonify(error="listing not found"), 404
    return jsonify(rows(db.execute("""SELECT r.id,r.listing_id,r.buyer_name AS buyer,r.rating,r.comment,r.created_at
        FROM reviews r WHERE r.listing_id=? ORDER BY r.created_at DESC, r.id DESC""", (listing_id,))))


@api.post("/admin/listings/<listing_id>/reviews")
@require_auth("admin")
def admin_create_review(listing_id):
    data = body()
    try:
        rating = int(data.get("rating", 0))
    except (TypeError, ValueError):
        return jsonify(error="rating must be a number between 1 and 5"), 400
    if rating < 1 or rating > 5:
        return jsonify(error="rating must be between 1 and 5"), 400
    comment = str(data.get("comment", "")).strip()
    if not comment or len(comment) > 2000:
        return jsonify(error="comment must be 1-2000 characters"), 400
    buyer = str(data.get("buyer_name", "")).strip() or "Anonymous"
    created_at = str(data.get("created_at", "")).strip()
    if created_at and not re.fullmatch(r"\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?", created_at):
        return jsonify(error="created_at must be YYYY-MM-DD or YYYY-MM-DD HH:MM:SS"), 400
    db = get_db()
    if not db.execute("SELECT 1 FROM listings WHERE id=?", (listing_id,)).fetchone():
        return jsonify(error="listing not found"), 404
    cursor = db.execute(
        "INSERT INTO reviews(listing_id,buyer_name,rating,comment,created_at) VALUES (?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP))",
        (listing_id, buyer, rating, comment, created_at or None),
    )
    audit("create_review", f"{listing_id}:{cursor.lastrowid}")
    db.commit()
    return jsonify(id=cursor.lastrowid), 201


@api.delete("/admin/reviews/<int:review_id>")
@require_auth("admin")
def admin_delete_review(review_id):
    db = get_db()
    result = db.execute("DELETE FROM reviews WHERE id=?", (review_id,))
    if not result.rowcount:
        return jsonify(error="review not found"), 404
    audit("delete_review", str(review_id))
    db.commit()
    return "", 204


@api.get("/admin/users")
@require_auth("admin")
def admin_users():
    return jsonify(rows(get_db().execute("SELECT id,username,role,created_at FROM users ORDER BY created_at DESC")))


@api.patch("/admin/users/<int:user_id>")
@require_auth("admin")
def admin_update_user(user_id):
    data = body(); role = data.get("role")
    if role not in ("buyer", "vendor", "admin"): return jsonify(error="role must be buyer, vendor, or admin"), 400
    db = get_db(); result = db.execute("UPDATE users SET role=? WHERE id=?", (role,user_id))
    if not result.rowcount: return jsonify(error="user not found"), 404
    audit("change_user_role", str(user_id)); db.commit(); return "", 204


@api.post("/admin/users")
@require_auth("admin")
def admin_create_user():
    data = body(); username = str(data.get("username", "")).strip(); password = str(data.get("password", "")); role = data.get("role", "buyer")
    if len(username) < 3 or len(username) > 40 or len(password) < 4: return jsonify(error="username must be 3-40 chars and password at least 4 chars"), 400
    if role not in ("buyer", "vendor", "admin"): return jsonify(error="invalid role"), 400
    db = get_db()
    try:
        cursor = db.execute("INSERT INTO users(username,password_hash,role) VALUES (?,?,?)", (username, generate_password_hash(password), role))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'BTC', 0, ?)", (cursor.lastrowid, "btc_demo_" + uuid.uuid4().hex))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'XMR', 0, ?)", (cursor.lastrowid, "xmr_demo_" + uuid.uuid4().hex))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'USDT', 0, ?)", (cursor.lastrowid, "usdt_demo_" + uuid.uuid4().hex))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'TRX', 0, ?)", (cursor.lastrowid, "trx_demo_" + uuid.uuid4().hex))
        if role == "vendor": db.execute("INSERT OR IGNORE INTO vendor_profiles(user_id) VALUES (?)", (cursor.lastrowid,))
    except Exception:
        return jsonify(error="username is unavailable"), 409
    audit("create_user", username); db.commit(); return jsonify(id=cursor.lastrowid), 201


@api.delete("/admin/users/<int:user_id>")
@require_auth("admin")
def admin_delete_user(user_id):
    db = get_db(); user = db.execute("SELECT username FROM users WHERE id=?", (user_id,)).fetchone()
    if not user: return jsonify(error="user not found"), 404
    if user_id == g.user["id"]: return jsonify(error="you cannot delete the signed-in administrator"), 409
    db.execute("DELETE FROM carts WHERE user_id=?", (user_id,))
    db.execute("DELETE FROM wallets WHERE user_id=?", (user_id,))
    db.execute("DELETE FROM transactions WHERE user_id=?", (user_id,))
    db.execute("DELETE FROM vendor_profiles WHERE user_id=?", (user_id,))
    db.execute("DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE buyer_id=? )", (user_id,))
    db.execute("DELETE FROM orders WHERE buyer_id=?", (user_id,))
    db.execute("DELETE FROM listings WHERE vendor_id=?", (user_id,))
    db.execute("DELETE FROM reviews WHERE user_id=?", (user_id,))
    db.execute("DELETE FROM ticket_messages WHERE sender_id=?", (user_id,))
    db.execute("DELETE FROM tickets WHERE user_id=?", (user_id,))
    db.execute("DELETE FROM messages WHERE sender_id=?", (user_id,))
    db.execute("DELETE FROM conversations WHERE user_a=? OR user_b=?", (user_id,user_id))
    db.execute("DELETE FROM users WHERE id=?", (user_id,))
    audit("delete_user", user["username"]); db.commit(); return "", 204


@api.delete("/admin/listings/<listing_id>")
@require_auth("admin")
def admin_delete_listing(listing_id):
    db = get_db(); listing = db.execute("SELECT id FROM listings WHERE id=?", (listing_id,)).fetchone()
    if not listing: return jsonify(error="listing not found"), 404
    db.execute("DELETE FROM listings WHERE id=?", (listing_id,)); audit("delete_listing", listing_id); db.commit(); return "", 204


@api.get("/admin/categories")
@require_auth("admin")
def admin_categories():
    return jsonify(rows(get_db().execute(
        "SELECT id,slug,name,parent_id,enabled,sort_order FROM categories ORDER BY sort_order,name"
    )))


@api.post("/admin/categories")
@require_auth("admin")
def admin_create_category():
    data = body(); name = str(data.get("name", "")).strip(); slug = str(data.get("slug", "")).strip().lower()
    if not name or not slug: return jsonify(error="name and slug are required"), 400
    try: sort_order = int(data.get("sort_order", 0))
    except (TypeError, ValueError): return jsonify(error="sort_order must be a number"), 400
    db = get_db()
    try:
        cursor = db.execute("INSERT INTO categories(slug,name,enabled,sort_order) VALUES (?,?,?,?)",
                            (slug, name, int(bool(data.get("enabled", True))), sort_order))
        audit("create_category", slug); db.commit()
    except Exception:
        return jsonify(error="slug is already in use"), 409
    return jsonify(id=cursor.lastrowid), 201


@api.patch("/admin/categories/<int:category_id>")
@require_auth("admin")
def admin_update_category(category_id):
    data = body(); allowed = {"slug", "name", "enabled", "sort_order"}
    changes = {key: value for key, value in data.items() if key in allowed}
    if not changes: return jsonify(error="no editable fields supplied"), 400
    if "name" in changes and not str(changes["name"]).strip(): return jsonify(error="name cannot be empty"), 400
    if "slug" in changes and not str(changes["slug"]).strip(): return jsonify(error="slug cannot be empty"), 400
    if "slug" in changes: changes["slug"] = str(changes["slug"]).strip().lower()
    if "name" in changes: changes["name"] = str(changes["name"]).strip()
    if "enabled" in changes: changes["enabled"] = int(bool(changes["enabled"]))
    if "sort_order" in changes:
        try: changes["sort_order"] = int(changes["sort_order"])
        except (TypeError, ValueError): return jsonify(error="sort_order must be a number"), 400
    db = get_db()
    if not db.execute("SELECT 1 FROM categories WHERE id=?", (category_id,)).fetchone():
        return jsonify(error="category not found"), 404
    try:
        db.execute("UPDATE categories SET " + ", ".join(f"{key}=?" for key in changes) + " WHERE id=?",
                   [*changes.values(), category_id])
        audit("update_category", str(category_id)); db.commit()
    except Exception:
        return jsonify(error="slug is already in use"), 409
    return "", 204


@api.get("/admin/payment-addresses")
@require_auth("admin")
def admin_payment_addresses():
    return jsonify(rows(get_db().execute(
        "SELECT id,coin,network,address,label,enabled,created_at FROM payment_addresses ORDER BY coin,network,id"
    )))


@api.post("/admin/payment-addresses")
@require_auth("admin")
def admin_create_payment_address():
    data = body(); coin = str(data.get("coin", "")).strip().upper()
    network = str(data.get("network", "")).strip(); address = str(data.get("address", "")).strip()
    label = str(data.get("label", "")).strip()
    if coin not in ("BTC", "XMR", "USDT", "TRX") or not network or not address:
        return jsonify(error="coin, network and address are required"), 400
    db = get_db()
    try:
        cursor = db.execute("INSERT INTO payment_addresses(coin,network,address,label,enabled) VALUES (?,?,?,?,?)",
                            (coin, network, address, label, int(bool(data.get("enabled", True)))))
        audit("create_payment_address", f"{coin}/{network}"); db.commit()
    except Exception:
        return jsonify(error="this payment address already exists"), 409
    return jsonify(id=cursor.lastrowid), 201


@api.patch("/admin/payment-addresses/<int:address_id>")
@require_auth("admin")
def admin_update_payment_address(address_id):
    data = body(); allowed = {"coin", "network", "address", "label", "enabled"}
    changes = {key: value for key, value in data.items() if key in allowed}
    if not changes: return jsonify(error="no editable fields supplied"), 400
    if "coin" in changes:
        changes["coin"] = str(changes["coin"]).strip().upper()
        if changes["coin"] not in ("BTC", "XMR", "USDT", "TRX"): return jsonify(error="invalid coin"), 400
    for key in ("network", "address", "label"):
        if key in changes: changes[key] = str(changes[key]).strip()
    if "network" in changes and not changes["network"]: return jsonify(error="network cannot be empty"), 400
    if "address" in changes and not changes["address"]: return jsonify(error="address cannot be empty"), 400
    if "enabled" in changes: changes["enabled"] = int(bool(changes["enabled"]))
    db = get_db()
    if not db.execute("SELECT 1 FROM payment_addresses WHERE id=?", (address_id,)).fetchone():
        return jsonify(error="payment address not found"), 404
    try:
        db.execute("UPDATE payment_addresses SET " + ", ".join(f"{key}=?" for key in changes) + " WHERE id=?",
                   [*changes.values(), address_id])
        audit("update_payment_address", str(address_id)); db.commit()
    except Exception:
        return jsonify(error="this payment address already exists"), 409
    return "", 204


@api.delete("/admin/payment-addresses/<int:address_id>")
@require_auth("admin")
def admin_delete_payment_address(address_id):
    db = get_db(); result = db.execute("DELETE FROM payment_addresses WHERE id=?", (address_id,))
    if not result.rowcount: return jsonify(error="payment address not found"), 404
    audit("delete_payment_address", str(address_id)); db.commit(); return "", 204


@api.get("/admin/wallets/transactions")
@require_auth("admin")
def admin_transactions():
    return jsonify(rows(get_db().execute("""SELECT t.id,t.user_id,u.username,t.type,t.coin,t.amount,t.status,
        t.confirmations,t.destination,t.created_at FROM transactions t JOIN users u ON u.id=t.user_id
        ORDER BY t.created_at DESC"""))) 


@api.patch("/admin/wallets/transactions/<transaction_id>")
@require_auth("admin")
def admin_update_transaction(transaction_id):
    status = body().get("status")
    if status not in ("pending", "approved", "rejected", "sent", "confirmed"):
        return jsonify(error="invalid transaction status"), 400
    db = get_db(); result = db.execute("UPDATE transactions SET status=? WHERE id=?", (status, transaction_id))
    if not result.rowcount: return jsonify(error="transaction not found"), 404
    audit("update_transaction", transaction_id); db.commit(); return "", 204


@api.post("/admin/broadcast")
@require_auth("admin")
def admin_send_broadcast():
    data = body(); subject = str(data.get("subject", "")).strip(); message = str(data.get("message", "")).strip()
    recipient_name = str(data.get("recipient_username", "")).strip()
    if not subject or not message: return jsonify(error="subject and message are required"), 400
    db = get_db(); recipient = None
    if recipient_name:
        recipient = db.execute("SELECT id FROM users WHERE username=?", (recipient_name,)).fetchone()
        if not recipient: return jsonify(error="recipient not found"), 404
    recipients = [recipient] if recipient else db.execute("SELECT id FROM users").fetchall()
    broadcast_id = "B" + uuid.uuid4().hex[:10].upper()
    db.execute("INSERT INTO broadcasts(id,admin_id,recipient_id,subject,message,audience,delivered_count) VALUES (?,?,?,?,?,?,?)",
               (broadcast_id, g.user["id"], recipient["id"] if recipient else None, subject, message,
                "single" if recipient else "all", len(recipients)))
    for item in recipients:
        db.execute("INSERT INTO notifications(id,user_id,title,body) VALUES (?,?,?,?)",
                   ("NT-" + uuid.uuid4().hex[:12].upper(), item["id"], subject, message))
    audit("send_broadcast", broadcast_id); db.commit()
    return jsonify(id=broadcast_id, sent=len(recipients)), 201


@api.delete("/admin/categories/<int:category_id>")
@require_auth("admin")
def admin_delete_category(category_id):
    db = get_db(); category = db.execute("SELECT name FROM categories WHERE id=?", (category_id,)).fetchone()
    if not category: return jsonify(error="category not found"), 404
    if db.execute("SELECT COUNT(*) FROM listings WHERE category_id=?", (category_id,)).fetchone()[0]: return jsonify(error="category is in use by listings"), 409
    db.execute("DELETE FROM categories WHERE id=?", (category_id,)); audit("delete_category", category["name"]); db.commit(); return "", 204


@api.get("/admin/broadcasts")
@require_auth("admin")
def admin_broadcast_history():
    db = get_db()
    return jsonify(rows(db.execute("""SELECT b.id,b.subject,b.message,b.sent_at,u.username AS admin,
      r.username AS recipient FROM broadcasts b JOIN users u ON u.id=b.admin_id
      LEFT JOIN users r ON r.id=b.recipient_id ORDER BY b.sent_at DESC""")))


@api.get("/admin/notices")
@require_auth("admin")
def admin_notices():
    return jsonify(rows(get_db().execute("SELECT id,title,body,priority,active,schedule_mode,starts_at,ends_at,sort_order,version,created_at FROM notices ORDER BY sort_order,created_at DESC")))


@api.post("/admin/notices")
@require_auth("admin")
def admin_create_notice():
    data=body(); title=str(data.get("title","")).strip(); body_text=str(data.get("body","")).strip()
    if not title or not body_text:return jsonify(error="title and body are required"),400
    mode=str(data.get("schedule_mode","always"));
    if mode not in ("always","scheduled","manual"):return jsonify(error="invalid schedule mode"),400
    db=get_db(); notice_id="N"+uuid.uuid4().hex[:10].upper()
    db.execute("INSERT INTO notices(id,title,body,priority,active,schedule_mode,starts_at,ends_at,sort_order,version) VALUES (?,?,?,?,?,?,?,?,?,?)",
      (notice_id,title,body_text,str(data.get("priority","normal")),int(bool(data.get("active",True))),mode,data.get("starts_at"),data.get("ends_at"),int(data.get("sort_order",0)),1))
    audit("create_notice",notice_id);db.commit();return jsonify(id=notice_id),201


@api.patch("/admin/notices/<notice_id>")
@require_auth("admin")
def admin_update_notice(notice_id):
    data=body(); db=get_db(); notice=db.execute("SELECT version FROM notices WHERE id=?",(notice_id,)).fetchone()
    if not notice:return jsonify(error="notice not found"),404
    allowed={"title","body","priority","active","schedule_mode","starts_at","ends_at","sort_order"}; changes={k:v for k,v in data.items() if k in allowed}
    if not changes:return jsonify(error="no editable fields supplied"),400
    if "body" in changes or "title" in changes: changes["version"]=(notice["version"]+1)
    db.execute("UPDATE notices SET "+", ".join(f"{k}=?" for k in changes)+" WHERE id=?",[*changes.values(),notice_id])
    audit("update_notice",notice_id);db.commit();return "",204


@api.delete("/admin/notices/<notice_id>")
@require_auth("admin")
def admin_delete_notice(notice_id):
    db=get_db(); result=db.execute("DELETE FROM notices WHERE id=?",(notice_id,))
    if not result.rowcount:return jsonify(error="notice not found"),404
    audit("delete_notice",notice_id);db.commit();return "",204


@api.get("/notifications")
@require_auth()
def notifications():
    db=get_db(); return jsonify(rows(db.execute("SELECT id,title,body,read_at,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC",(g.user["id"],))))


@api.patch("/notifications/<notification_id>/read")
@require_auth()
def mark_notification_read(notification_id):
    db=get_db(); db.execute("UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?",(notification_id,g.user["id"]));db.commit();return "",204


@api.patch("/admin/orders/<order_id>/payment")
@require_auth("admin")
def admin_confirm_payment(order_id):
    data=body(); action=data.get("action")
    if action not in ("confirmed","failed","expired"):return jsonify(error="invalid payment action"),400
    db=get_db(); order=db.execute("SELECT buyer_id,status FROM orders WHERE id=?",(order_id,)).fetchone()
    if not order:return jsonify(error="order not found"),404
    status="in_escrow" if action=="confirmed" else "failed"
    db.execute("UPDATE orders SET status=? WHERE id=?",(status,order_id))
    title="Payment confirmed" if action=="confirmed" else "Payment failed"
    reason=str(data.get("reason", ""))
    body_text=f"Order {order_id} payment was confirmed." if action=="confirmed" else f"Order {order_id} payment failed or expired. {reason}".strip()
    db.execute("INSERT INTO notifications(id,user_id,title,body) VALUES (?,?,?,?)",("NT-"+uuid.uuid4().hex[:12].upper(),order["buyer_id"],title,body_text))
    audit("confirm_payment" if action=="confirmed" else "reject_payment",order_id);db.commit();return "",204


@api.get("/site-settings")
def site_settings_public():
    db=get_db(); settings=dict(SITE_DEFAULTS)
    settings.update({row["key"]:row["value"] for row in db.execute("SELECT key,value FROM site_settings")})
    return jsonify(settings)


@api.get("/admin/settings")
@require_auth("admin")
def site_settings_admin():
    db=get_db(); settings=dict(SITE_DEFAULTS)
    settings.update({row["key"]:row["value"] for row in db.execute("SELECT key,value FROM site_settings")})
    return jsonify(settings)


@api.put("/admin/settings")
@require_auth("admin")
def site_settings_update():
    data=body(); db=get_db()
    allowed=("site_name","site_logo","site_tagline","footer_text","stats_mode","uptime_mode","fake_uptime_hours","accent_color")
    updates={}
    for key in allowed:
        if key not in data: continue
        value=str(data[key]).strip()
        if key == "stats_mode" and value not in ("real","simulated"):
            return jsonify(error="stats_mode must be real or simulated"), 400
        if key == "uptime_mode" and value not in ("real","fake"):
            return jsonify(error="uptime_mode must be real or fake"), 400
        if key == "fake_uptime_hours":
            try:
                hours = int(value)
            except ValueError:
                return jsonify(error="fake_uptime_hours must be an integer between 0 and 23"), 400
            if not 0 <= hours <= 23:
                return jsonify(error="fake_uptime_hours must be an integer between 0 and 23"), 400
            value = str(hours)
        if key == "accent_color":
            if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
                return jsonify(error="accent_color must be a six-digit hex color"), 400
            value = value.lower()
        updates[key]=value
    for key,value in updates.items():
        db.execute("INSERT INTO site_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",(key,value))
    if "uptime_mode" in updates or "fake_uptime_hours" in updates:
        # Changing the fake clock restarts the hourly countdown from now.
        db.execute(
            "INSERT INTO site_settings(key,value) VALUES ('fake_uptime_set_at',?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (str(int(time.time())),),
        )
    audit("update_site_settings","site branding"); db.commit(); return "",204


@api.patch("/account/password")
@require_auth()
def change_password():
    data = body(); current = str(data.get("current_password", "")); new = str(data.get("new_password", ""))
    if len(new) < 4: return jsonify(error="new password must be at least 4 characters"), 400
    db = get_db(); stored = db.execute("SELECT password_hash FROM users WHERE id=?", (g.user["id"],)).fetchone()
    if not stored or not check_password_hash(stored["password_hash"], current): return jsonify(error="current password is incorrect"), 400
    db.execute("UPDATE users SET password_hash=? WHERE id=?", (generate_password_hash(new), g.user["id"]))
    audit("change_password", g.user["username"]); db.commit(); return "", 204


@api.get("/account/summary")
@require_auth()
def account_summary():
    db=get_db(); user_id=g.user["id"]
    balances=rows(db.execute("SELECT coin,available FROM wallets WHERE user_id=? ORDER BY coin",(user_id,)))
    order_count=db.execute("SELECT COUNT(*) FROM orders WHERE buyer_id=?",(user_id,)).fetchone()[0]
    open_orders=db.execute("SELECT COUNT(*) FROM orders WHERE buyer_id=? AND status NOT IN ('finalized','cancelled','failed')",(user_id,)).fetchone()[0]
    ticket_count=db.execute("SELECT COUNT(*) FROM tickets WHERE user_id=?",(user_id,)).fetchone()[0]
    unread=db.execute("""SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id=m.conversation_id
      WHERE (c.user_a=? OR c.user_b=?) AND m.sender_id!=? AND m.read_at IS NULL""",(user_id,user_id,user_id)).fetchone()[0]
    recent_orders=rows(db.execute("SELECT id,status,total_usd,created_at FROM orders WHERE buyer_id=? ORDER BY created_at DESC LIMIT 5",(user_id,)))
    recent_tickets=rows(db.execute("SELECT id,subject,status,updated_at FROM tickets WHERE user_id=? ORDER BY updated_at DESC LIMIT 5",(user_id,)))
    return jsonify(balances=balances,order_count=order_count,open_orders=open_orders,ticket_count=ticket_count,
      unread_messages=unread,recent_orders=recent_orders,recent_tickets=recent_tickets)
