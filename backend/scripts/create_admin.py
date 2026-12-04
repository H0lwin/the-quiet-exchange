"""Create or promote a local administrator account."""
from pathlib import Path
import argparse
import getpass
import sys

from werkzeug.security import generate_password_hash

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from app.db import get_db


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or promote a Flask administrator")
    parser.add_argument("username", help="Administrator username")
    args = parser.parse_args()

    username = args.username.strip()
    if len(username) < 3 or len(username) > 40:
        parser.error("username must contain 3-40 characters")
    password = getpass.getpass("New administrator password: ")
    confirmation = getpass.getpass("Confirm password: ")
    if password != confirmation:
        parser.error("password confirmation does not match")
    if len(password) < 4:
        parser.error("password must contain at least 4 characters")

    app = create_app()
    with app.app_context():
        db = get_db()
        user = db.execute("SELECT id FROM users WHERE username=?", (username,)).fetchone()
        if user:
            db.execute("UPDATE users SET password_hash=?, role='admin' WHERE id=?", (generate_password_hash(password), user["id"]))
            action = "promoted"
        else:
            db.execute("INSERT INTO users(username,password_hash,role) VALUES (?,?, 'admin')", (username, generate_password_hash(password)))
            action = "created"
            user_id = db.execute("SELECT id FROM users WHERE username=?", (username,)).fetchone()["id"]
            db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'BTC', 0, ?)", (user_id, "btc_admin_" + username))
            db.execute("INSERT INTO wallets(user_id,coin,available,deposit_address) VALUES (?, 'XMR', 0, ?)", (user_id, "xmr_admin_" + username))
        db.commit()

    print(f"Administrator '{username}' {action}. Role is admin.")


if __name__ == "__main__":
    main()
