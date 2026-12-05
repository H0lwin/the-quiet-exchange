import sqlite3
import time
from pathlib import Path

from flask import current_app, g
from werkzeug.security import generate_password_hash


def get_db():
    if "db" not in g:
        path = current_app.config["DATABASE_PATH"]
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        g.db = sqlite3.connect(path, timeout=10)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
        # Concurrent readers plus short writes: WAL and a busy timeout keep the
        # API responsive when the admin panel writes while shoppers read.
        g.db.execute("PRAGMA journal_mode = WAL")
        g.db.execute("PRAGMA synchronous = NORMAL")
        g.db.execute("PRAGMA busy_timeout = 5000")
    return g.db


def close_db(_error=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    db = get_db()
    db.executescript("""
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'buyer', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, parent_id INTEGER,
      enabled INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(parent_id) REFERENCES categories(id)
    );
    CREATE TABLE IF NOT EXISTS vendor_profiles (
      user_id INTEGER PRIMARY KEY, level INTEGER NOT NULL DEFAULT 1, rating REAL NOT NULL DEFAULT 0,
      sales INTEGER NOT NULL DEFAULT 0, trust INTEGER NOT NULL DEFAULT 0, joined TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_seen TEXT NOT NULL DEFAULT 'offline', online INTEGER NOT NULL DEFAULT 0, ships_from TEXT NOT NULL DEFAULT 'Worldwide',
      description TEXT NOT NULL DEFAULT '', pgp_key TEXT NOT NULL DEFAULT '', FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS content_pages (
      slug TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, text TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY, value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payment_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT, coin TEXT NOT NULL CHECK(coin IN ('BTC','XMR','USDT','TRX')),
      network TEXT NOT NULL, address TEXT NOT NULL, label TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(coin,network,address)
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id INTEGER, action TEXT NOT NULL, target TEXT NOT NULL, ip_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(admin_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS listings (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', category_id INTEGER,
      vendor_id INTEGER NOT NULL, price_usd REAL NOT NULL CHECK(price_usd >= 0), stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
      status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ships_from TEXT NOT NULL DEFAULT 'Worldwide', ships_to TEXT NOT NULL DEFAULT 'Worldwide', escrow INTEGER NOT NULL DEFAULT 1,
      finalize_early INTEGER NOT NULL DEFAULT 0, refund_policy TEXT NOT NULL DEFAULT '', digital_delivery TEXT NOT NULL DEFAULT 'Digital delivery after payment confirmation.',
      FOREIGN KEY(category_id) REFERENCES categories(id), FOREIGN KEY(vendor_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS listing_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id TEXT NOT NULL, url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0, is_primary INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(listing_id) REFERENCES listings(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS broadcasts (
      id TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, recipient_id INTEGER,
      subject TEXT NOT NULL, message TEXT NOT NULL, audience TEXT NOT NULL DEFAULT 'all', delivered_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'sent', sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(admin_id) REFERENCES users(id), FOREIGN KEY(recipient_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS notices (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal',
      active INTEGER NOT NULL DEFAULT 1, schedule_mode TEXT NOT NULL DEFAULT 'always', starts_at TEXT,
      ends_at TEXT, sort_order INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS notice_seen (
      user_id INTEGER NOT NULL, notice_id TEXT NOT NULL, version INTEGER NOT NULL,
      PRIMARY KEY(user_id,notice_id,version), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
      read_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS wallets (
      user_id INTEGER NOT NULL, coin TEXT NOT NULL CHECK(coin IN ('BTC','XMR','USDT','TRX')), available REAL NOT NULL DEFAULT 0,
      deposit_address TEXT NOT NULL, PRIMARY KEY(user_id,coin), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, type TEXT NOT NULL CHECK(type IN ('deposit','withdrawal','escrow_hold','escrow_release','fee')),
      coin TEXT NOT NULL CHECK(coin IN ('BTC','XMR','USDT','TRX')), amount REAL NOT NULL, status TEXT NOT NULL, confirmations INTEGER NOT NULL DEFAULT 0,
      destination TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY, user_a INTEGER NOT NULL, user_b INTEGER NOT NULL, subject TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_a) REFERENCES users(id), FOREIGN KEY(user_b) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id TEXT NOT NULL, sender_id INTEGER NOT NULL, body TEXT NOT NULL,
      read_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY(sender_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, subject TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Open',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS ticket_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id TEXT NOT NULL, sender_id INTEGER NOT NULL, body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
      FOREIGN KEY(sender_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS carts (
      user_id INTEGER NOT NULL, listing_id TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0),
      PRIMARY KEY(user_id, listing_id), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(listing_id) REFERENCES listings(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, buyer_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'awaiting_payment_confirmation',
      total_usd REAL NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(buyer_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS order_items (
      order_id TEXT NOT NULL, listing_id TEXT NOT NULL, title TEXT NOT NULL, quantity INTEGER NOT NULL, unit_price REAL NOT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id TEXT NOT NULL, user_id INTEGER,
      buyer_name TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(listing_id) REFERENCES listings(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
    );
    """)
    # Expand legacy wallet and transaction CHECK constraints without losing existing rows.
    for table, create_sql in (
        ("wallets", """CREATE TABLE wallets_new (
          user_id INTEGER NOT NULL, coin TEXT NOT NULL CHECK(coin IN ('BTC','XMR','USDT','TRX')), available REAL NOT NULL DEFAULT 0,
          deposit_address TEXT NOT NULL, PRIMARY KEY(user_id,coin), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        )"""),
        ("transactions", """CREATE TABLE transactions_new (
          id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, type TEXT NOT NULL CHECK(type IN ('deposit','withdrawal','escrow_hold','escrow_release','fee')),
          coin TEXT NOT NULL CHECK(coin IN ('BTC','XMR','USDT','TRX')), amount REAL NOT NULL, status TEXT NOT NULL, confirmations INTEGER NOT NULL DEFAULT 0,
          destination TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        )""")
    ):
        coin_columns = [row[1] for row in db.execute(f"PRAGMA table_info({table})")]
        table_sql = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone()
        needs_migration = coin_columns and table_sql and "USDT" not in (table_sql[0] or "")
        if needs_migration:
            allowed = db.execute(f"SELECT DISTINCT coin FROM {table}").fetchall()
            unsupported = [row[0] for row in allowed if row[0] not in ("BTC","XMR","USDT","TRX")]
            if unsupported:
                raise RuntimeError(f"unsupported coin values in {table}: {unsupported}")
            db.execute("PRAGMA foreign_keys = OFF")
            db.execute(create_sql)
            db.execute(f"INSERT OR IGNORE INTO {table}_new SELECT * FROM {table}")
            db.execute(f"DROP TABLE {table}")
            db.execute(f"ALTER TABLE {table}_new RENAME TO {table}")
            db.execute("PRAGMA foreign_keys = ON")
    listing_columns = {row[1] for row in db.execute("PRAGMA table_info(listings)")}
    for name, definition in (
        ("ships_from", "TEXT NOT NULL DEFAULT 'Worldwide'"),
        ("ships_to", "TEXT NOT NULL DEFAULT 'Worldwide'"),
        ("escrow", "INTEGER NOT NULL DEFAULT 1"),
        ("finalize_early", "INTEGER NOT NULL DEFAULT 0"),
        ("refund_policy", "TEXT NOT NULL DEFAULT ''"),
        ("digital_delivery", "TEXT NOT NULL DEFAULT 'Digital delivery after payment confirmation.'"),
    ):
        if name not in listing_columns:
            db.execute(f"ALTER TABLE listings ADD COLUMN {name} {definition}")

    seeded_at = str(int(time.time()))
    db.execute("INSERT OR IGNORE INTO site_settings(key,value) VALUES ('fake_orders_anchor', ?)", (seeded_at,))
    db.execute("INSERT OR IGNORE INTO site_settings(key,value) VALUES ('fake_uptime_set_at', ?)", (seeded_at,))

    # Neutral categories are part of the schema-level defaults, so a production
    # database starts with the same navigation as the demo database.
    category_rows = (("digital-goods", "Digital Goods"), ("software", "Software"), ("guides", "Guides & Tutorials"), ("services", "Services"), ("accounts", "Accounts"), ("other", "Other"))
    for index, (slug, name) in enumerate(category_rows):
        db.execute("INSERT OR IGNORE INTO categories (slug,name,sort_order) VALUES (?,?,?)", (slug, name, index))

    demo = bool(current_app.config.get("DEMO_DATA", True))
    if demo:
        # Idempotent development fixtures. They use the exact neutral categories
        # used by the frontend and share one well-known password.
        accounts = (("admin", "admin"), ("vendor_demo", "vendor"), ("buyer_demo", "buyer"), ("NorthByte", "vendor"), ("quietmerchant", "vendor"), ("d3ltaR", "vendor"), ("oakandash", "vendor"), ("papertrail", "vendor"), ("m0nolith", "vendor"), ("fernlake", "vendor"), ("coldstorage", "vendor"), ("sable_and_co", "vendor"), ("greywolf_supply", "vendor"))
    else:
        # Production bootstraps exactly one administrator, and only when the
        # database does not already contain one.
        accounts = ()
        if not db.execute("SELECT 1 FROM users WHERE role='admin'").fetchone():
            admin_password = str(current_app.config.get("ADMIN_PASSWORD", ""))
            if len(admin_password) < 12:
                raise RuntimeError("ADMIN_PASSWORD (12+ characters) is required to create the first production administrator")
            admin_username = str(current_app.config.get("ADMIN_USERNAME", "admin")).strip() or "admin"
            accounts = ((admin_username, "admin"),)
    for username, role in accounts:
        password = "change-me-now" if demo else str(current_app.config.get("ADMIN_PASSWORD", ""))
        db.execute("INSERT OR IGNORE INTO users (username,password_hash,role) VALUES (?,?,?)", (username, generate_password_hash(password), role))

    if not demo:
        # First-run placeholders keep the public content pages reachable until an
        # administrator replaces them. No demo vendors, listings, orders or
        # wallets are created in production.
        pages = (("rules", "Rules", "Add the marketplace rules in Admin → Content."), ("faq", "FAQ", "Add the FAQ in Admin → Content."), ("mirrors", "Mirrors", "Publish the signed mirror list in Admin → Content."), ("canary", "Canary", "Publish the signed canary in Admin → Content."), ("pgp", "PGP Key", "Publish the marketplace PGP key in Admin → Content."))
        for slug, title, content in pages:
            db.execute("INSERT OR IGNORE INTO content_pages(slug,title,content) VALUES (?,?,?)", (slug, title, content))
        db.commit()
        return

    vendor_rows = (("greywolf_supply",5,99.2,4812,97,"Worldwide"),("NorthByte",4,98.7,2290,93,"EU"),("quietmerchant",4,97.9,1876,91,"US"),("d3ltaR",3,96.4,903,86,"Worldwide"),("oakandash",3,98.1,1104,89,"UK"),("papertrail",2,94.6,341,78,"EU"),("m0nolith",5,99.6,6320,98,"Worldwide"),("fernlake",2,92.3,188,71,"CA"),("coldstorage",3,97.0,760,84,"US"),("sable_and_co",1,89.5,47,60,"AU"))
    for name, level, rating, sales, trust, origin in vendor_rows:
        uid = db.execute("SELECT id FROM users WHERE username=?", (name,)).fetchone()[0]
        db.execute("""INSERT OR IGNORE INTO vendor_profiles(user_id,level,rating,sales,trust,joined,last_seen,online,ships_from,description,pgp_key)
          VALUES (?,?,?,?,?,'2022-01-01','1 hour ago',0,?,?,?)""", (uid,level,rating,sales,trust,origin, f"Established vendor operating from {origin}. Communication via PGP preferred.", "-----BEGIN PGP PUBLIC KEY BLOCK-----\nDEMO KEY — DO NOT USE\n-----END PGP PUBLIC KEY BLOCK-----"))
    titles = (("Complete Privacy Handbook 2026 Edition (PDF, 340 pages)","guides"),("Python Automation Scripts Bundle v4","software"),("Premium Website Template Pack (25 themes)","digital-goods"),("Logo Design - 3 concepts, unlimited revisions","services"),("Streaming Account - 12 months, full warranty","accounts"),("Linux Hardening Guide for Beginners","guides"),("Stock Photo Pack - 1,200 HQ Images","digital-goods"),("File Encryption Utility - Lifetime License","software"),("VPN Subscription - 1 Year, 5 Devices","accounts"),("Article Writing - 1,000 words, any topic","services"),("Rust Programming from Zero (Video Course)","guides"),("Office Suite License Key (Retail)","software"),("Cloud Storage 2TB - 6 months","accounts"),("Vintage Postcard Collection Scans (300)","other"),("Custom Order - Contact Before Buying","other"),("Fiction E-Book Bundle (50 titles, EPUB)","digital-goods"),("Telegram Bot Framework + Docs","software"),("Secure Email Setup Walkthrough","guides"),("Landing Page Development (HTML/CSS)","services"),("Music Loop Pack - 800 royalty-free loops","digital-goods"),("Password Manager Migration Guide","guides"),("Disk Cleanup & Backup Tool Pro","software"),("Document Translation EN/DE/FR (per page)","services"),("Resume Template Pack (40 designs)","digital-goods"),("Web Scraping Masterclass (PDF + code)","guides"),("Streaming Account - 3 months","accounts"),("Icon Set - 4,000 SVG icons","digital-goods"),("Personal Finance Spreadsheet Toolkit","other"),("Browser Fingerprinting Explained","guides"),("Antivirus License - 2 Years","software"),("Banner & Social Graphics Design (set of 5)","services"),("Self-Hosting Guide: Home Server Setup","guides"),("VPN Subscription - 6 Months","accounts"),("Cookbook E-Book Collection (120 recipes)","digital-goods"),("Shell Scripting Cheat Sheets + Examples","guides"),("Mobile App UI Kit (Figma)","digital-goods"),("Code Review & Bug Fix (per hour)","services"),("Rare Coin Catalogue Scans","other"),("Cloud Storage 500GB - 12 months","accounts"),("Network Monitor Utility - Lifetime","software"))
    vendors = [v[0] for v in vendor_rows]
    for i, (title, category) in enumerate(titles):
        vendor_id = db.execute("SELECT id FROM users WHERE username=?", (vendors[(i * 7) % len(vendors)],)).fetchone()[0]
        category_id = db.execute("SELECT id FROM categories WHERE slug=?", (category,)).fetchone()[0]
        db.execute("""INSERT OR IGNORE INTO listings(id,title,description,category_id,vendor_id,price_usd,stock,status,created_at)
          VALUES (?,?,?,?,?,?,?,?,?)""", (f"L{10423 + i * 131}", title, f"{title}. Delivered digitally after simulated checkout.", category_id, vendor_id, round(((i * 37) % 90) + 4.99, 2), 0 if i % 9 == 4 else 5 + ((i * 13) % 240), "active", f"2026-11-{28 - (i % 27):02d} 12:00:00"))
    review_comments = (
        "Fast delivery, exactly as described. Thanks.",
        "Good vendor, will order again.",
        "Took a bit longer than expected but the vendor communicated well.",
        "A+ quality and clear instructions.",
        "Item works. 5/5",
        "Second order, consistent as always.",
        "Had a small issue, vendor resolved it quickly.",
        "Decent, nothing special.",
        "Instructions were clear. Recommended.",
        "Slow responses but the product is fine.",
    )
    review_masks = ("u***r", "k***9", "a***x", "m***t", "z***e", "p***2", "r***n", "j***o", "b***7", "t***s")
    if db.execute("SELECT COUNT(*) FROM reviews").fetchone()[0] == 0:
        for listing_index, listing_row in enumerate(db.execute("SELECT id FROM listings ORDER BY id").fetchall()):
            for offset in range(3 + (listing_index % 3)):
                score = 5 if (listing_index + offset) % 8 else 4
                if (listing_index * 7 + offset) % 19 == 0:
                    score = 3
                month = 11 - ((listing_index + offset) % 3)
                day = 2 + ((listing_index * 5 + offset * 7) % 26)
                hour = 8 + ((listing_index + offset * 3) % 12)
                minute = (listing_index * 17 + offset * 11) % 60
                db.execute(
                    "INSERT INTO reviews(listing_id,buyer_name,rating,comment,created_at) VALUES (?,?,?,?,?)",
                    (
                        listing_row["id"],
                        review_masks[(listing_index * 3 + offset) % len(review_masks)],
                        score,
                        review_comments[(listing_index * 7 + offset * 3) % len(review_comments)],
                        f"2026-{month:02d}-{day:02d} {hour:02d}:{minute:02d}:00",
                    ),
                )
    pages = (("rules","Rules","Use the service lawfully. Do not reuse passwords. Keep your recovery information offline."),("faq","FAQ","Q: How do I contact support?\nA: Open a support ticket from your account."),("mirrors","Mirrors","Verify mirror addresses through the PGP key before use."),("canary","Canary","-----BEGIN SIGNED MESSAGE-----\nDevelopment canary. No production assurance.\n-----END SIGNED MESSAGE-----"),("pgp","PGP Key","-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nDEVELOPMENT KEY — NOT FOR PRODUCTION USE\n\n-----END PGP PUBLIC KEY BLOCK-----"))
    for slug, title, content in pages: db.execute("INSERT OR IGNORE INTO content_pages(slug,title,content) VALUES (?,?,?)", (slug,title,content))
    db.execute("INSERT OR IGNORE INTO announcements(id,title,text,active) VALUES (1,'Scheduled maintenance','Scheduled maintenance Dec 5, 02:00-03:00 UTC.',1)")
    buyer_id = db.execute("SELECT id FROM users WHERE username='buyer_demo'").fetchone()[0]
    admin_id = db.execute("SELECT id FROM users WHERE username='admin'").fetchone()[0]
    db.execute("INSERT OR IGNORE INTO wallets(user_id,coin,available,deposit_address) VALUES (?,?,?,?)", (buyer_id, "BTC", 0.004210, "bc1q7x3k9m2pz8wvl4ytd6nq0rfsh5jugce3ka8xm2"))
    db.execute("INSERT OR IGNORE INTO wallets(user_id,coin,available,deposit_address) VALUES (?,?,?,?)", (buyer_id, "XMR", 1.4090, "84Fq3kZ7mWxV2bN9cPtR5yL1hJ6sD8gA4uE0iO3pQzXk7wB2nM5vC9xT1rY6sL8dF3gH4jK7lA2sD5fG8hJ1kL4zX"))
    db.execute("INSERT OR IGNORE INTO transactions(id,user_id,type,coin,amount,status,confirmations) VALUES ('TX-DEMO-001',?,'deposit','BTC',0.004210,'confirmed',6)", (buyer_id,))
    db.execute("INSERT OR IGNORE INTO conversations(id,user_a,user_b,subject) VALUES ('C-DEMO-001',?,?,?)", (buyer_id, admin_id, "Welcome to the market"))
    db.execute("INSERT OR IGNORE INTO messages(id,conversation_id,sender_id,body) VALUES (1,'C-DEMO-001',?,?)", (admin_id, "Welcome. Read the rules and never share personal information."))
    db.execute("INSERT OR IGNORE INTO tickets(id,user_id,subject,status) VALUES ('T-21007',?,?,'Open')", (buyer_id, "Cannot enable 2FA"))
    db.execute("INSERT OR IGNORE INTO ticket_messages(id,ticket_id,sender_id,body) VALUES (1,'T-21007',?,?)", (buyer_id, "This is a seeded development support ticket."))
    db.commit()
