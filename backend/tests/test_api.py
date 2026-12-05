import tempfile
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import create_app


def client():
    temp = tempfile.TemporaryDirectory()
    app = create_app({"TESTING": True, "SECRET_KEY": "test", "DATABASE_PATH": str(Path(temp.name) / "test.db")})
    return app.test_client(), temp


def test_health_and_seeded_listings():
    c, temp = client()
    assert c.get("/health").get_json()["status"] == "ok"
    listings = c.get("/api/listings")
    assert listings.status_code == 200
    assert len(listings.get_json()) == 40
    assert {"id", "title", "cat", "vendor", "price", "stock", "desc"} <= listings.get_json()[0].keys()
    assert len(c.get("/api/vendors").get_json()) == 10
    assert c.get("/api/content/rules").get_json()["title"] == "Rules"
    temp.cleanup()


def test_register_and_cart():
    c, temp = client()
    created = c.post("/api/auth/register", json={"username": "newbuyer", "password": "long-enough-password"})
    token = created.get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert c.put("/api/cart/L10423", json={"quantity": 1}, headers=headers).status_code == 204
    assert len(c.get("/api/cart", headers=headers).get_json()) == 1
    temp.cleanup()


def test_auth_me_and_token_errors():
    c, temp = client()
    session = c.post("/api/auth/login", json={"username": "buyer_demo", "password": "change-me-now"}).get_json()
    headers = {"Authorization": f"Bearer {session['token']}"}

    me = c.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.get_json()["user"]["username"] == "buyer_demo"

    missing = c.get("/api/auth/me")
    assert missing.status_code == 401 and missing.get_json()["error"] == "authentication required"

    # A saved token must fail with a message the frontend can act on, so a
    # stale session is cleared instead of surfacing a raw error on every page.
    invalid = c.get("/api/auth/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert invalid.status_code == 401
    assert invalid.get_json()["error"] in ("invalid token", "session expired")
    temp.cleanup()


def test_admin_dashboard_endpoints():
    c, temp = client()
    token = c.post("/api/auth/login", json={"username": "admin", "password": "change-me-now"}).get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    categories = c.get("/api/admin/categories", headers=headers)
    assert categories.status_code == 200 and categories.get_json()
    created = c.post("/api/admin/categories", headers=headers, json={"name": "Test category", "slug": "test-category", "sort_order": 99})
    assert created.status_code == 201
    category_id = created.get_json()["id"]
    assert c.patch(f"/api/admin/categories/{category_id}", headers=headers, json={"enabled": 0}).status_code == 204
    assert c.delete(f"/api/admin/categories/{category_id}", headers=headers).status_code == 204

    wallet = c.post("/api/admin/payment-addresses", headers=headers, json={"coin": "BTC", "network": "Bitcoin", "address": "bc1qtest", "label": "Test"})
    assert wallet.status_code == 201
    address_id = wallet.get_json()["id"]
    assert any(item["id"] == address_id for item in c.get("/api/admin/payment-addresses", headers=headers).get_json())
    assert any(item["id"] == address_id for item in c.get("/api/payment-addresses").get_json())
    assert c.patch(f"/api/admin/payment-addresses/{address_id}", headers=headers, json={"enabled": 0}).status_code == 204
    assert c.delete(f"/api/admin/payment-addresses/{address_id}", headers=headers).status_code == 204

    assert c.get("/api/admin/wallets/transactions", headers=headers).status_code == 200
    assert c.get("/api/admin/listings/L10423", headers=headers).status_code == 200
    broadcast = c.post("/api/admin/broadcast", headers=headers, json={"subject": "Test", "message": "Hello", "recipient_username": "buyer_demo"})
    assert broadcast.status_code == 201 and broadcast.get_json()["sent"] == 1
    temp.cleanup()


def test_public_stats_vendor_filter_and_listing_profile():
    c, temp = client()
    stats = c.get("/api/stats")
    assert stats.status_code == 200
    payload = stats.get_json()
    assert payload["active_listings"] >= 40 and payload["vendors"] >= 10 and "uptime" in payload

    filtered = c.get("/api/listings?vendor=NorthByte")
    assert filtered.status_code == 200 and filtered.get_json()
    assert all(item["vendor"] == "NorthByte" for item in filtered.get_json())

    listing = c.get("/api/listings/L10423").get_json()
    assert "images" in listing and "vendorProfile" in listing
    assert listing["vendorProfile"]["level"] >= 1
    temp.cleanup()


def test_account_password_change_and_messaging():
    c, temp = client()
    token = c.post("/api/auth/login", json={"username": "buyer_demo", "password": "change-me-now"}).get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert c.patch("/api/account/password", headers=headers, json={"current_password": "wrong", "new_password": "new-pass"}).status_code == 400
    assert c.patch("/api/account/password", headers=headers, json={"current_password": "change-me-now", "new_password": "new-pass"}).status_code == 204
    assert c.post("/api/auth/login", json={"username": "buyer_demo", "password": "new-pass"}).status_code == 200

    started = c.post("/api/messages", headers=headers, json={"recipient": "NorthByte", "subject": "Hello", "message": "Question about an item."})
    assert started.status_code == 201
    conversation_id = started.get_json()["id"]
    thread = c.get(f"/api/messages/{conversation_id}", headers=headers).get_json()
    assert thread["messages"][0]["body"] == "Question about an item."
    temp.cleanup()


def test_order_flow_and_admin_payment_confirmation():
    c, temp = client()
    buyer = c.post("/api/auth/login", json={"username": "buyer_demo", "password": "change-me-now"}).get_json()["token"]
    buyer_headers = {"Authorization": f"Bearer {buyer}"}
    assert c.put("/api/cart/L10423", headers=buyer_headers, json={"quantity": 1}).status_code == 204
    order = c.post("/api/orders", headers=buyer_headers)
    assert order.status_code == 201
    order_id = order.get_json()["id"]
    assert c.get("/api/orders", headers=buyer_headers).get_json()[0]["items"]

    admin = c.post("/api/auth/login", json={"username": "admin", "password": "change-me-now"}).get_json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin}"}
    queued = c.get("/api/admin/orders", headers=admin_headers)
    assert queued.status_code == 200 and any(item["id"] == order_id for item in queued.get_json())
    assert c.patch(f"/api/admin/orders/{order_id}/payment", headers=admin_headers, json={"action": "confirmed"}).status_code == 204
    assert c.get(f"/api/orders/{order_id}", headers=buyer_headers).get_json()["status"] == "in_escrow"
    assert c.patch(f"/api/orders/{order_id}", headers=buyer_headers, json={"status": "finalized"}).status_code == 204
    temp.cleanup()


def test_seeded_user_can_use_wallet_messages_and_tickets():
    c, temp = client()
    token = c.post("/api/auth/login", json={"username": "buyer_demo", "password": "change-me-now"}).get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    wallet = c.get("/api/wallet", headers=headers)
    assert wallet.status_code == 200 and {"BTC", "XMR"} == {x["coin"] for x in wallet.get_json()["balances"]}
    conversations = c.get("/api/messages", headers=headers)
    assert conversations.status_code == 200 and conversations.get_json()
    ticket = c.post("/api/tickets", headers=headers, json={"subject": "Test request", "message": "Please help."})
    assert ticket.status_code == 201
    assert c.get(f"/api/tickets/{ticket.get_json()['id']}", headers=headers).status_code == 200
    temp.cleanup()


def test_stats_modes_keep_real_fields_and_bounds():
    c, temp = client()
    admin = c.post("/api/auth/login", json={"username": "admin", "password": "change-me-now"}).get_json()["token"]
    headers = {"Authorization": f"Bearer {admin}"}

    simulated = c.get("/api/stats").get_json()
    listings = c.get("/api/listings").get_json()
    assert simulated["mode"] == "simulated"
    assert simulated["active_listings"] == len(listings)
    assert simulated["uptime"]
    assert simulated["vendors"] >= simulated["real_vendors"] >= 10
    assert 0 <= simulated["orders_24h"]
    assert 0 <= simulated["users_online"] <= 9

    assert c.put("/api/admin/settings", headers=headers, json={"stats_mode": "real"}).status_code == 204
    live = c.get("/api/stats").get_json()
    assert live["mode"] == "real"
    assert live["vendors"] == live["real_vendors"]
    assert live["active_listings"] == simulated["active_listings"]

    assert c.put("/api/admin/settings", headers=headers, json={"stats_mode": "nonsense"}).status_code == 400
    assert c.put("/api/admin/settings", headers=headers, json={"stats_mode": "simulated"}).status_code == 204
    temp.cleanup()


def test_fake_uptime_and_monotonic_orders():
    from app.stats import order_increments

    # Orders grow one at a time, irregularly, and never go backwards.
    start = 1_700_000_000.0
    samples = [order_increments(start, start + offset) for offset in range(0, 12 * 3600, 300)]
    assert samples == sorted(samples)
    assert all(0 <= b - a <= 1 for a, b in zip(samples, samples[1:]))
    assert 6 <= samples[-1] <= 150

    c, temp = client()
    admin = c.post("/api/auth/login", json={"username": "admin", "password": "change-me-now"}).get_json()["token"]
    headers = {"Authorization": f"Bearer {admin}"}

    assert c.put("/api/admin/settings", headers=headers, json={"uptime_mode": "fake", "fake_uptime_hours": 7}).status_code == 204
    fake = c.get("/api/stats").get_json()
    assert fake["uptime_mode"] == "fake"
    assert fake["uptime"] == "7h"

    assert c.put("/api/admin/settings", headers=headers, json={"fake_uptime_hours": 24}).status_code == 400
    assert c.put("/api/admin/settings", headers=headers, json={"uptime_mode": "nonsense"}).status_code == 400

    assert c.put("/api/admin/settings", headers=headers, json={"uptime_mode": "real"}).status_code == 204
    assert c.get("/api/stats").get_json()["uptime_mode"] == "real"
    temp.cleanup()


def test_reviews_listing_vendor_and_admin_management():
    c, temp = client()
    public = c.get("/api/listings/L10423/reviews")
    assert public.status_code == 200 and public.get_json()
    first = public.get_json()[0]
    assert {"id", "listing_id", "buyer", "rating", "comment", "created_at"} <= first.keys()

    vendor = c.get("/api/reviews?vendor=NorthByte")
    assert vendor.status_code == 200 and vendor.get_json()
    assert all(item["item"] for item in vendor.get_json())

    admin = c.post("/api/auth/login", json={"username": "admin", "password": "change-me-now"}).get_json()["token"]
    headers = {"Authorization": f"Bearer {admin}"}
    assert c.post("/api/admin/listings/L10423/reviews", headers=headers, json={"rating": 6, "comment": "bad"}).status_code == 400
    created = c.post("/api/admin/listings/L10423/reviews", headers=headers, json={"rating": 5, "comment": "Excellent service.", "buyer_name": "tester", "created_at": "2026-11-01"})
    assert created.status_code == 201
    review_id = created.get_json()["id"]
    listed = c.get("/api/admin/listings/L10423/reviews", headers=headers).get_json()
    assert any(item["id"] == review_id and item["buyer"] == "tester" for item in listed)
    assert c.delete(f"/api/admin/reviews/{review_id}", headers=headers).status_code == 204
    assert c.post("/api/admin/listings/L10423/reviews", headers=headers, json={"rating": 4, "comment": "ok"}).status_code == 201
    temp.cleanup()


def test_accent_colour_setting_round_trip_and_validation():
    c, temp = client()
    admin = c.post("/api/auth/login", json={"username": "admin", "password": "change-me-now"}).get_json()["token"]
    headers = {"Authorization": f"Bearer {admin}"}

    assert c.put("/api/admin/settings", headers=headers, json={"accent_color": "#3ba55d"}).status_code == 204
    assert c.get("/api/site-settings").get_json()["accent_color"] == "#3ba55d"
    assert c.put("/api/admin/settings", headers=headers, json={"accent_color": "orange"}).status_code == 400
    assert c.put("/api/admin/settings", headers=headers, json={"accent_color": "#D98A2E"}).status_code == 204
    assert c.get("/api/site-settings").get_json()["accent_color"] == "#d98a2e"
    temp.cleanup()
