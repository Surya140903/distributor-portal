# Riyaz — Distributor & Inventory Management

One shared login for **HEAD** and **DISTRIBUTOR** users. Persistent SQLite database, seeded test accounts, inventory, reserved-stock orders, and stock requests.

## Quick start (local)

```bash
npm install
npm run dev
```

Open **http://localhost:3000**

On first run the app creates `data/riyaz.db`, applies the schema, and seeds users + sample products automatically.

## Sample login credentials

| Role | Login name | Password |
|---|---|---|
| Head (exactly one) | `head` | `Head@123` |
| Distributor 1 | `dist1` | `Dist@123` |
| Distributor 2 | `dist2` | `Dist@123` |
| Distributor 3 | `dist3` | `Dist@123` |

Passwords are stored as **bcrypt hashes** — never plain text.

## Host online (free)

### Option A — Temporary public URL (already usable while `npm run dev` runs)

```bash
npx localtunnel --port 3000
```

Share the printed `https://….loca.lt` link. If the browser asks for a tunnel password, use your public IP (shown by the tunnel page / `curl ifconfig.me`).

### Option B — Permanent free host on Render

1. Push this project to GitHub (reconnect with `gh auth login` if needed).
2. In [Render](https://dashboard.render.com) → **New → Web Service** → connect the repo.
3. Use:
   - **Runtime:** Node
   - **Build:** `npm ci && npm run build`
   - **Start:** `npm run start`
   - **Plan:** Free
4. Environment variables:
   - `SESSION_SECRET` = long random string
   - `DATABASE_PATH` = `/opt/render/project/src/data/riyaz.db`
   - `NODE_VERSION` = `22`

A `render.yaml` and `Dockerfile` are included for one-click / Docker deploys.

**Note:** Render free services sleep after idle time; the first visit after sleep can take ~30–60s. SQLite data on free instances can reset on some redeploys — fine for demos; for production later, move the DB to a managed Postgres.

## Users table

| Column | Purpose |
|---|---|
| id | Unique user ID |
| login_name | Username for login |
| password_hash | bcrypt hash |
| phone_number | Mobile number |
| full_name / company / address | Profile details |
| is_active | Soft activate/deactivate |
| **role** | `HEAD` or `DISTRIBUTOR` (drives permissions) |

- Exactly **one** HEAD (unique index).
- Distributors cannot create Head accounts or change roles.

## End-to-end test workflow

1. Login as `head` / `Head@123` → manage inventory.
2. Logout → login as `dist1` / `Dist@123` → place an order.
3. Login as `head` → accept → dispatch.
4. Login as `dist1` → confirm status.
5. Test **Request Stock** when qty > available.

## Scripts

```bash
npm run dev      # http://localhost:3000
npm run build
npm run start
npm run seed
```

## Environment (optional)

```bash
SESSION_SECRET=change-me-to-a-long-random-string
DATABASE_PATH=data/riyaz.db
```
