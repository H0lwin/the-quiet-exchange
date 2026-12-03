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
