# Universal Pipes Dealer Portal

Shared login for **Above Head Admin / Head** and **dealer** users. Production: **Hostinger Web Apps + Turso**.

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
| **Admin** | `/admin` | Full ops + **payment confirmation**, system-wide receivables |
| **Distributor** | `/admin` | Inventory, dealers under hierarchy, order fulfillment, receivables (read-only payments) |
| **Dealer** | `/distributor` | Catalog ordering, cart, own orders, outstanding balances |

## Login credentials

| Role | Login name | Password |
|---|---|---|
| Admin | `riyazadmin` | `P@ssw0rd` |
| Distributor | `riyaz` | `P@ssw0rd` |
| Dealer 1 | `dist1` | `Dist@123` |
| Dealer 2 | `dist2` | `Dist@123` |
| Dealer 3 | `dist3` | `Dist@123` |

Demo account hints are not shown on the login page.

## Payments workflow

1. Dealer places an order → payment status starts as **Pending**, balance = order total.
2. Dealer pays offline (UPI / cash / bank).
3. Sign in as **Admin** → **Payments**, select the order, enter amount, confirm.
4. System records the payment, updates amount paid / balance due, and sets status to **Partially Paid** or **Received**.
5. Distributor and Admin monitor collections on **Receivables**. Dealers see balances on **My Orders**.

Only **Admin** can confirm or change payment records. Distributors and dealers have read-only payment visibility.

## Market price updates

From **Inventory → Market price update**, Admin can raise or lower prices:

- **Weekly** or **monthly** market cycle (or one-off)
- By **percent**, **fixed ₹ amount**, or **set exact price**
- Scope: all active products, one category, or one product
- Optional dealer notifications + price-change history log

## Host online — Hostinger + Turso

### 1) Turso database (shared; keep even if app host changes)

```bash
curl -sSfL https://get.tur.so/install.sh | bash
turso auth login
turso db create distributor-portal
turso db show distributor-portal --url
turso db tokens create distributor-portal
```

### 2) Deploy on Hostinger Web Apps (Node.js / Next.js)

1. Websites → Web Apps → Add website → connect GitHub `distributor-portal` (`main`).
2. Domain: `dealersportal.universalpipes.online` (or another subdomain — do not overwrite the marketing site).
3. Framework: Next.js · Node 22.x · Root `/` · Output `.next`.
4. Build uses `next build --webpack` (required on Hostinger; Turbopack worker TCP is blocked).

Set environment variables:

- `TURSO_DATABASE_URL` = Turso URL
- `TURSO_AUTH_TOKEN` = Turso token
- `SESSION_SECRET` = long random string
- `SESSION_IDLE_HOURS` = `2`
- `NEXT_PUBLIC_SITE_URL` = `https://dealersportal.universalpipes.online`

First login seeds Above Head, Head, 3 dealers, and sample products automatically.

## Notes

- Product images are stored as compact data URLs (max ~900KB) so hosting needs no file disk.
- SQLite data lives in Turso (persists across deploys).
