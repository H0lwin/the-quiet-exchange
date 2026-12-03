# The Quiet Exchange API

Flask/SQLite backend for local development of the existing frontend. It provides token-based authentication, public catalog endpoints, persisted carts and a simulated checkout flow. It intentionally contains **no real wallet, payment, escrow, or anonymous-network integrations**.

The public catalog response uses the frontend's existing names exactly: a listing has `cat`, `sub`, `vendor`, `price`, `from`, `to`, `escrow`, `fe`, `posted`, and `desc`; vendor and category fields follow `src/lib/mock-data.ts`. This makes moving each remaining mock-backed route to the API non-breaking.

## Run locally

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python run.py
```

The API runs at `http://127.0.0.1:5000`; `GET /health` confirms it is live. The first start creates `instance/quiet_exchange.db` and seeds these development accounts (change or remove before any deployment):

| Username | Password | Role |
| --- | --- | --- |
| `admin` | `change-me-now` | admin |
| `vendor_demo` | `change-me-now` | vendor |
| `buyer_demo` | `change-me-now` | buyer |

## Main endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Receive a bearer token |
| GET | `/api/categories`, `/api/listings`, `/api/listings/:id` | Public catalog |
| GET/PUT/DELETE | `/api/cart`, `/api/cart/:listingId` | Authenticated cart |
| POST/GET | `/api/orders` | Simulated checkout and order history |
| GET | `/api/orders/:id` | Order details and items |
| GET/POST | `/api/messages`, `/api/messages/:id` | Private inbox and messages |
| GET/POST | `/api/tickets`, `/api/tickets/:id` | Support tickets and replies |
| GET/POST | `/api/wallet`, `/api/wallet/withdrawals` | Simulated balances, ledger and withdrawal queue |
| POST/PATCH | `/api/admin/listings`, `/api/admin/listings/:id` | Vendor/admin listing management |
| GET/PATCH | `/api/admin/users`, `/api/admin/users/:id` | User administration |
| GET/POST/PATCH | `/api/admin/categories` | Category administration |
| GET/PATCH | `/api/admin/wallets/transactions` | Transaction review queue |
| GET/PUT | `/api/content/:slug`, `/api/admin/content/:slug` | Public/static content and admin updates |

Set `Authorization: Bearer <token>` for protected routes. Search listings with `GET /api/listings?q=template&category=digital-goods`.

## Frontend connection

The login and registration pages, plus authenticated cart mutations, now call this Flask API. The frontend defaults to `http://127.0.0.1:5000`. For another URL, create a root `.env.local` file:

```ini
VITE_API_URL=http://127.0.0.1:5000
```

Run the two processes in separate terminals:

```powershell
# terminal 1
cd backend; .\.venv\Scripts\Activate.ps1; python run.py

# terminal 2 (project root)
npm run dev
```

The API also exposes frontend-shaped `/api/categories`, `/api/listings`, `/api/vendors`, `/api/announcements`, and `/api/content/:slug` endpoints. Admin listing and content edits are persisted and write an audit-log row.

## Database behaviour

`create_app()` always runs the schema bootstrap. On first run it creates `backend/instance/quiet_exchange.db`, all application tables, development users, category/listing fixtures, wallet records, an inbox conversation and a support ticket. Passwords are never stored in plaintext; they use Werkzeug's `scrypt` hash. The seeded development password is intentionally published only for local use—replace accounts and set a strong `SECRET_KEY` before deployment.

## Test

```powershell
cd backend
python -m pytest
```
