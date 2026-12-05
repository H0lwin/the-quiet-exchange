# The Quiet Exchange

Build the complete frontend of an onion-style anonymous marketplace website, following the attached spec exactly (full text in the attached file). Frontend only, using React + TypeScript + Tailwind, with realistic mock data and no backend. The goal is a UI that looks like a real, long-running Tor marketplace: utilitarian, dense, functional, and trustworthy through plainness. It must NOT look like a modern SaaS startup or a flashy crypto landing page. Use only the neutral placeholder categories from the spec (Digital Goods, Software, Guides & Tutorials, Services, Accounts, Other), around 40 listings, around 10 vendors, all pages listed in the spec wired together with a persistent mock auth state and mock cart state.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/03c3a0b3-c3f8-4c5e-89bf-93b942de7dc3).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

The frontend expects the Flask API on `http://127.0.0.1:5000`. Run it from the repository root:

```sh
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python run.py
```

Demo accounts (development only) use the password `change-me-now`: `admin`, `greywolf_supply`, `buyer_demo`.

## Production

The frontend builds to a Nitro/Cloudflare bundle, and the API runs as a
containerized WSGI app (gunicorn on Linux, waitress on Windows) with SQLite on
a persistent volume.

### 1. API environment

```sh
cp backend/.env.production.example backend/.env.production
```

Fill in `SECRET_KEY` (32+ random characters) and `ADMIN_PASSWORD` (12+
characters). Leave `SEED_DEMO_DATA=false` so no demo vendors, listings,
reviews or wallets are created. The first administrator is created only when
the database has no admin yet.

Generate a secret:

```sh
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### 2. Start the API

```sh
# Linux/macOS
./scripts/deploy-backend.sh

# Windows
./scripts/deploy-backend.ps1
```

The API listens on `127.0.0.1:5000`; put Caddy, Nginx or a Cloudflare Tunnel
in front for TLS. If the frontend is hosted on a different origin, set
`CORS_ORIGINS` to that exact origin (comma separated).

### 3. Build and deploy the frontend

```sh
# Same origin behind a proxy (recommended): leave VITE_API_URL empty.
# Separate API host: set VITE_API_URL=https://api.example.com in .env.production
./scripts/deploy-frontend.sh

# Windows
./scripts/deploy-frontend.ps1
```

`npm run build` alone produces the bundle in `.output/`; the deploy scripts
then publish it with `npx nitro deploy --prebuilt`.

### Operations

```sh
./scripts/check.sh             # typecheck + frontend tests + backend tests + build
./scripts/backup-db.sh 14      # online SQLite backup, keep 14 copies
```

PowerShell equivalents: `scripts/check.ps1`, `scripts/backup-db.ps1`.

Backups use SQLite's online backup API and can run against the live container.
Store them off the host as well.

### Production checklist

- `APP_ENV=production` and a unique `SECRET_KEY` of 32+ characters.
- `SEED_DEMO_DATA=false`; confirm no demo users exist after first boot.
- TLS terminates at the proxy; `TRUST_PROXY=1` only when that proxy is trusted.
- `CORS_ORIGINS` lists only the real frontend origin, or stays empty for
  same-origin hosting.
- Schedule `backup-db` (for example hourly) and test restoring a backup.
- Tokens expire after `TOKEN_MAX_AGE_HOURS` (default 24); rotating
  `SECRET_KEY` signs everyone out.

