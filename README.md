# Dealer Portal

One shared login for **Riyaz (distributor / HEAD)** and **dealer** users. Free hosting: **Vercel + Turso**.

## Quick start (local)

```bash
npm install
npm run dev
```

Open **http://localhost:3000**

Without Turso env vars, the app uses a local SQLite file at `data/riyaz.db` via libSQL.

## Roles at a glance

| Role | Home | Focus |
|---|---|---|
| **Head** | `/admin` | Inventory, distributors, order fulfillment, stock requests |
| **Distributor** | `/distributor` | Overview, catalog ordering, cart, own orders & stock asks |

## Sample login credentials

| Role | Login name | Password |
|---|---|---|
| Head / Riyaz (exactly one) | `head` | `Head@123` |
| Dealer 1 | `dist1` | `Dist@123` |
| Dealer 2 | `dist2` | `Dist@123` |
| Dealer 3 | `dist3` | `Dist@123` |

Set `NEXT_PUBLIC_HIDE_DEMO_CREDENTIALS=true` to hide the demo account box on the login page.

## Market price updates

From **Inventory → Market price update**, Riyaz can raise or lower prices:

- **Weekly** or **monthly** market cycle (or one-off)
- By **percent**, **fixed ₹ amount**, or **set exact price**
- Scope: all active products, one category, or one product
- Optional dealer notifications + price-change history log

## Host online (free) — Vercel + Turso

### 1) Create a free Turso database

```bash
curl -sSfL https://get.tur.so/install.sh | bash
turso auth login
turso db create distributor-portal
turso db show distributor-portal --url
turso db tokens create distributor-portal
```

### 2) Deploy to Vercel (free)

```bash
npx vercel login
npx vercel --prod
```

Set these environment variables in the Vercel project:

- `TURSO_DATABASE_URL` = Turso URL from `turso db show … --url`
- `TURSO_AUTH_TOKEN` = token from `turso db tokens create …`
- `SESSION_SECRET` = long random string

First login seeds Head + 3 dealers + sample products automatically.

## Notes

- Product images are stored as compact data URLs (max ~900KB) so free serverless hosting needs no file disk.
- SQLite data lives in Turso (persists across deploys).
