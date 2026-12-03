import uuid

from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from .auth import create_token, require_auth
from .db import get_db

api = Blueprint("api", __name__)


def rows(items): return [dict(item) for item in items]
def body(): return request.get_json(silent=True) or {}


def listing_contract(item):
    """Field names deliberately mirror src/lib/mock-data.ts in the frontend."""
    data = dict(item)
    return {
        "id": data["id"], "title": data["title"], "cat": data.get("category_slug"), "sub": "",
        "vendor": data["vendor"], "price": data["price_usd"], "stock": data["stock"],
        "sold": data.get("sales", 0), "from": data.get("ships_from", "Worldwide"), "to": "Worldwide",
        "escrow": True, "fe": False, "posted": data["created_at"][:10],
        "rating": data.get("rating", 0), "desc": data["description"],
    }


def audit(action, target):
    db = get_db()
    db.execute("INSERT INTO audit_log(admin_id,action,target,ip_hash) VALUES (?,?,?,?)", (g.user["id"], action, target, "local-development"))


@api.post("/auth/register")
def register():
    data = body(); username = str(data.get("username", "")).strip(); password = str(data.get("password", ""))
    if len(username) < 3 or len(username) > 40 or len(password) < 10:
        return jsonify(error="username must be 3-40 chars and password at least 10 chars"), 400
    db = get_db()
    try:
        cursor = db.execute("INSERT INTO users (username,password_hash) VALUES (?,?)", (username, generate_password_hash(password)))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'BTC', 0, ?)", (cursor.lastrowid, "btc_demo_" + uuid.uuid4().hex))
        db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'XMR', 0, ?)", (cursor.lastrowid, "xmr_demo_" + uuid.uuid4().hex))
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


@api.patch("/account/password")
@require_auth()
def change_password():
    data = body(); current = str(data.get("current_password", "")); new = str(data.get("new_password", ""))
    db = get_db(); user = db.execute("SELECT password_hash FROM users WHERE id=?", (g.user["id"],)).fetchone()
    if not check_password_hash(user["password_hash"], current): return jsonify(error="current password is incorrect"), 400
    if len(new) < 10: return jsonify(error="new password must be at least 10 characters"), 400
    db.execute("UPDATE users SET password_hash=? WHERE id=?", (generate_password_hash(new),g.user["id"])); db.commit(); return "", 204


@api.get("/categories")
def categories():
    db = get_db()
    result = []
    for category in db.execute("SELECT id,slug,name FROM categories WHERE enabled=1 ORDER BY sort_order,name"):
        count = db.execute("SELECT COUNT(*) FROM listings WHERE category_id=? AND status='active'", (category["id"],)).fetchone()[0]
        result.append({"slug": category["slug"], "name": category["name"], "count": count, "subs": []})
    return jsonify(result)


@api.get("/listings")
def listings():
    db = get_db(); category = request.args.get("category"); query = request.args.get("q", "").strip()
    sql = """SELECT l.*, c.slug AS category_slug,c.name AS category_name,u.username AS vendor,
             vp.rating,vp.sales,vp.ships_from FROM listings l JOIN users u ON u.id=l.vendor_id
             LEFT JOIN categories c ON c.id=l.category_id LEFT JOIN vendor_profiles vp ON vp.user_id=u.id WHERE l.status='active'"""
    params = []
    if category: sql += " AND c.slug=?"; params.append(category)
    if query: sql += " AND (l.title LIKE ? OR l.description LIKE ?)"; params += [f"%{query}%", f"%{query}%"]
    sql += " ORDER BY l.created_at DESC"
    return jsonify([listing_contract(item) for item in db.execute(sql, params)])


@api.get("/listings/<listing_id>")
def listing(listing_id):
    item = get_db().execute("""SELECT l.*,c.slug AS category_slug,c.name AS category_name,u.username AS vendor,vp.rating,vp.sales,vp.ships_from
        FROM listings l JOIN users u ON u.id=l.vendor_id LEFT JOIN categories c ON c.id=l.category_id LEFT JOIN vendor_profiles vp ON vp.user_id=u.id
        WHERE l.id=? AND l.status='active'""", (listing_id,)).fetchone()
    return (jsonify(listing_contract(item)), 200) if item else (jsonify(error="listing not found"), 404)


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


@api.get("/announcements")
def announcements():
    return jsonify(rows(get_db().execute("SELECT id,title,text,created_at AS date FROM announcements WHERE active=1 ORDER BY created_at DESC")))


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
    return jsonify(id=order_id, status="awaiting_payment", total_usd=total), 201


@api.get("/orders")
@require_auth()
def orders():
    return jsonify(rows(get_db().execute("SELECT id,status,total_usd,created_at FROM orders WHERE buyer_id=? ORDER BY created_at DESC", (g.user["id"],))))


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
    if coin not in ("BTC", "XMR") or amount <= 0 or len(destination) < 12: return jsonify(error="coin, positive amount and destination are required"), 400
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
    listing_id = "L" + uuid.uuid4().hex[:8].upper(); db = get_db()
    db.execute("INSERT INTO listings(id,title,description,category_id,vendor_id,price_usd,stock,status) VALUES (?,?,?,?,?,?,?,?)", (listing_id, str(data["title"]).strip(), str(data.get("description", "")), data["category_id"], g.user["id"], price, stock, "pending" if g.user["role"] == "vendor" else "active")); db.commit()
    if g.user["role"] == "admin": audit("create_listing", listing_id)
    return jsonify(id=listing_id), 201


@api.patch("/admin/listings/<listing_id>")
@require_auth("admin", "vendor")
def update_listing(listing_id):
    data = body(); allowed = {"title", "description", "category_id", "price_usd", "stock", "status"}
    changes = {k: v for k, v in data.items() if k in allowed}
    if not changes: return jsonify(error="no editable fields supplied"), 400
    db = get_db(); record = db.execute("SELECT vendor_id FROM listings WHERE id=?", (listing_id,)).fetchone()
    if not record: return jsonify(error="listing not found"), 404
    if g.user["role"] != "admin" and record["vendor_id"] != g.user["id"]: return jsonify(error="insufficient permissions"), 403
    if g.user["role"] != "admin": changes.pop("status", None)
    set_sql = ", ".join(f"{key}=?" for key in changes)
    db.execute(f"UPDATE listings SET {set_sql} WHERE id=?", [*changes.values(), listing_id])
    if g.user["role"] == "admin": audit("update_listing", listing_id)
    db.commit(); return "", 204


@api.put("/admin/content/<slug>")
@require_auth("admin")
def update_content(slug):
    data = body(); title = str(data.get("title", "")).strip(); content = str(data.get("content", ""))
    if not title or not content: return jsonify(error="title and content are required"), 400
    db = get_db(); db.execute("INSERT INTO content_pages(slug,title,content,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(slug) DO UPDATE SET title=excluded.title,content=excluded.content,updated_at=CURRENT_TIMESTAMP", (slug,title,content)); audit("update_content", slug); db.commit()
    return "", 204


@api.get("/admin/audit-log")
@require_auth("admin")
def audit_log():
    return jsonify(rows(get_db().execute("SELECT a.id,a.action,a.target,a.ip_hash,a.created_at,u.username AS admin FROM audit_log a LEFT JOIN users u ON u.id=a.admin_id ORDER BY a.created_at DESC LIMIT 200")))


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


@api.get("/admin/categories")
@require_auth("admin")
def admin_categories():
    return jsonify(rows(get_db().execute("SELECT id,slug,name,parent_id,enabled,sort_order FROM categories ORDER BY sort_order,name")))


@api.post("/admin/categories")
@require_auth("admin")
def admin_create_category():
    data = body(); slug = str(data.get("slug", "")).strip().lower(); name = str(data.get("name", "")).strip()
    if not slug.replace("-", "").isalnum() or not name: return jsonify(error="valid slug and name are required"), 400
    db = get_db()
    try: cursor = db.execute("INSERT INTO categories(slug,name,parent_id,enabled,sort_order) VALUES (?,?,?,?,?)", (slug,name,data.get("parent_id"),int(bool(data.get("enabled",True))),int(data.get("sort_order",0))))
    except Exception: return jsonify(error="category slug is already in use"), 409
    audit("create_category", slug); db.commit(); return jsonify(id=cursor.lastrowid), 201


@api.patch("/admin/categories/<int:category_id>")
@require_auth("admin")
def admin_update_category(category_id):
    data = body(); allowed = {"name","parent_id","enabled","sort_order"}; changes = {key:value for key,value in data.items() if key in allowed}
    if not changes: return jsonify(error="no editable fields supplied"), 400
    db = get_db(); result = db.execute("UPDATE categories SET " + ", ".join(f"{key}=?" for key in changes) + " WHERE id=?", [*changes.values(),category_id])
    if not result.rowcount: return jsonify(error="category not found"), 404
    audit("update_category", str(category_id)); db.commit(); return "", 204


@api.get("/admin/wallets/transactions")
@require_auth("admin")
def admin_transactions():
    return jsonify(rows(get_db().execute("SELECT t.*,u.username FROM transactions t JOIN users u ON u.id=t.user_id ORDER BY t.created_at DESC LIMIT 500")))


@api.patch("/admin/wallets/transactions/<tx_id>")
@require_auth("admin")
def admin_update_transaction(tx_id):
    status = body().get("status")
    if status not in ("pending","approved","rejected","sent","confirmed"): return jsonify(error="invalid transaction status"), 400
    db = get_db(); transaction = db.execute("SELECT * FROM transactions WHERE id=?", (tx_id,)).fetchone()
    if not transaction: return jsonify(error="transaction not found"), 404
    db.execute("UPDATE transactions SET status=? WHERE id=?", (status,tx_id)); audit("update_transaction",tx_id); db.commit(); return "", 204
