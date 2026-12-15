/**
 * Comprehensive local workflow tests for Universal Pipes dealer portal.
 * Uses isolated SQLite (DATABASE_PATH) — does not touch Turso / production.
 *
 * Run:
 *   env -u TURSO_DATABASE_URL -u TURSO_AUTH_TOKEN \
 *     TURSO_DATABASE_URL= TURSO_AUTH_TOKEN= \
 *     DATABASE_PATH=data/riyaz-test.db \
 *     BASE_URL=http://127.0.0.1:3000 \
 *     npx tsx scripts/comprehensive-local-test.ts
 */

import fs from "fs";
import path from "path";
import { SignJWT } from "jose";
import { createClient } from "@libsql/client";
import { verifyPassword } from "../src/lib/password";
import { placeOrder } from "../src/lib/db/orders";
import {
  confirmPayment,
  getDealerReceivables,
  getDistributorPaymentStats,
  getReceivablesSummary,
  listPaymentsForOrder,
} from "../src/lib/db/payments";
import { findUserByLogin, getOrder, listOrders, listProducts } from "../src/lib/db/queries";
import { canConfirmPayments, isAboveHead, isAdminRole } from "../src/lib/roles";
import { orderBalanceDue, derivePaymentStatus } from "../src/lib/types";
import { SESSION_COOKIE } from "../src/lib/session-constants";
import type { User, UserRole } from "../src/lib/types";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

/** Load SESSION_SECRET from .env.local if present (never logged). */
function loadSessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    const text = fs.readFileSync(envPath, "utf8");
    const line = text.split("\n").find((l) => l.startsWith("SESSION_SECRET="));
    if (line) {
      const value = line.slice("SESSION_SECRET=".length).trim();
      if (value) return value;
    }
  } catch {
    /* use default */
  }
  return "riyaz-dev-session-secret-change-me";
}

const SESSION_SECRET = loadSessionSecret();

type Result = {
  id: string;
  area: string;
  title: string;
  pass: boolean;
  detail: string;
};

const results: Result[] = [];

function record(
  id: string,
  area: string,
  title: string,
  pass: boolean,
  detail: string
) {
  results.push({ id, area, title, pass, detail });
  const mark = pass ? "PASS" : "FAIL";
  console.log(`[${mark}] ${id} ${title}${detail ? ` — ${detail}` : ""}`);
}

function approxEqual(a: number, b: number, eps = 0.02) {
  return Math.abs(a - b) <= eps;
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function mintCookie(user: User) {
  const token = await new SignJWT({
    userId: user.id,
    loginName: user.login_name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(new TextEncoder().encode(SESSION_SECRET));
  return `${SESSION_COOKIE}=${token}`;
}

async function httpGet(path: string, cookie?: string) {
  const res = await fetch(`${BASE_URL}${path}`, {
    redirect: "manual",
    headers: cookie ? { cookie } : {},
  });
  const location = res.headers.get("location") || "";
  const text = await res.text().catch(() => "");
  return { status: res.status, location, text, ok: res.ok };
}

async function assertLogin(
  id: string,
  login: string,
  password: string,
  expectedRole: UserRole
) {
  const user = await findUserByLogin(login);
  if (!user) {
    record(id, "Auth", `${login} login`, false, "user not found");
    return null;
  }
  const ok = await verifyPassword(password, user.password_hash);
  const roleOk = user.role === expectedRole || (expectedRole === "ABOVE_HEAD" && isAboveHead(user));
  const active = user.is_active;
  const pass = ok && roleOk && active;
  record(
    id,
    "Auth",
    `${login} authenticates as ${expectedRole}`,
    pass,
    `ok=${ok} role=${user.role} above=${isAboveHead(user)} active=${active}`
  );
  return pass ? user : null;
}

async function main() {
  // Force local SQLite for this process (Next may still use its own env for HTTP).
  process.env.TURSO_DATABASE_URL = "";
  process.env.TURSO_AUTH_TOKEN = "";
  if (!process.env.DATABASE_PATH) {
    process.env.DATABASE_PATH = "data/riyaz-test.db";
  }

  console.log("=== Comprehensive local tests ===");
  console.log(`DB: ${process.env.DATABASE_PATH}`);
  console.log(`BASE_URL: ${BASE_URL}`);
  console.log("");

  // Warm HTTP
  try {
    const health = await fetch(`${BASE_URL}/login`);
    if (!health.ok) throw new Error(`login page ${health.status}`);
  } catch (e) {
    console.error("Server not reachable at", BASE_URL, e);
    process.exit(2);
  }

  // ---------- A. Authentication ----------
  const above = await assertLogin("T01", "riyazadmin", "P@ssw0rd", "ABOVE_HEAD");
  const head = await assertLogin("T02", "riyaz", "P@ssw0rd", "HEAD");
  const dist = await assertLogin("T03", "dist1", "Dist@123", "DISTRIBUTOR");

  {
    const user = await findUserByLogin("dist1");
    const bad = user
      ? await verifyPassword("WrongPassword!", user.password_hash)
      : true;
    record(
      "T04",
      "Auth",
      "Invalid credentials rejected",
      bad === false,
      `verifyPassword(wrong)=${bad}`
    );
  }

  if (!above || !head || !dist) {
    console.error("Fatal: seed users missing — aborting remaining tests");
    summarizeAndExit();
    return;
  }

  const aboveCookie = await mintCookie(above);
  const headCookie = await mintCookie(head);
  const distCookie = await mintCookie(dist);

  // ---------- A. Access control (HTTP) ----------
  {
    const pages = [
      { path: "/admin", allow: "admin" },
      { path: "/admin/orders", allow: "admin" },
      { path: "/admin/receivables", allow: "admin" },
      { path: "/admin/payments", allow: "above" },
      { path: "/admin/distributors", allow: "admin" },
      { path: "/distributor", allow: "dist" },
      { path: "/distributor/catalog", allow: "dist" },
      { path: "/distributor/orders", allow: "dist" },
    ] as const;

    const roleCookies = [
      { name: "riyazadmin", cookie: aboveCookie, kind: "above" as const },
      { name: "head", cookie: headCookie, kind: "admin" as const },
      { name: "dist1", cookie: distCookie, kind: "dist" as const },
    ];

    let permittedOk = true;
    const notes: string[] = [];

    for (const role of roleCookies) {
      for (const page of pages) {
        const res = await httpGet(page.path, role.cookie);
        const redirectedHome =
          res.status === 307 || res.status === 302
            ? res.location.includes("/admin") ||
              res.location.includes("/distributor")
            : false;
        const reached = res.status === 200;
        const hasPaymentConfirmUi =
          /Confirm payment|name="order_id"|confirmOrderPayment/i.test(res.text);

        let shouldAccess = false;
        if (page.allow === "dist") shouldAccess = role.kind === "dist";
        else if (page.allow === "above") shouldAccess = role.kind === "above";
        else shouldAccess = role.kind === "above" || role.kind === "admin";

        if (shouldAccess) {
          if (page.allow === "above") {
            if (!hasPaymentConfirmUi) {
              permittedOk = false;
              notes.push(`${role.name}->${page.path} missing confirm UI`);
            }
          } else if (!reached && !redirectedHome) {
            permittedOk = false;
            notes.push(
              `${role.name}->${page.path} expected access got ${res.status} loc=${res.location}`
            );
          }
        } else if (page.allow === "above") {
          // Next soft-redirect may still return HTTP 200; UI must not expose confirm form.
          if (hasPaymentConfirmUi) {
            permittedOk = false;
            notes.push(`${role.name} LEAKED confirm UI on ${page.path}`);
          }
        } else if (reached && !redirectedHome && page.allow === "dist" && role.kind !== "dist") {
          // Admin hitting distributor routes should hard-redirect via middleware
          permittedOk = false;
          notes.push(`${role.name} LEAKED ${page.path}`);
        } else if (reached && page.allow === "admin" && role.kind === "dist") {
          permittedOk = false;
          notes.push(`${role.name} LEAKED ${page.path}`);
        }
      }
    }

    record(
      "T05",
      "Access",
      "Each role reaches only permitted pages",
      permittedOk,
      notes.slice(0, 6).join("; ") || "all permitted checks ok"
    );
  }

  {
    const unauth = await httpGet("/admin/orders");
    const unauthDist = await httpGet("/distributor/catalog");
    const pass =
      (unauth.status === 307 || unauth.status === 302) &&
      unauth.location.includes("/login") &&
      (unauthDist.status === 307 || unauthDist.status === 302) &&
      unauthDist.location.includes("/login");
    record(
      "T06",
      "Access",
      "Unauthenticated URL access redirects to login",
      pass,
      `admin=${unauth.status}->${unauth.location}; dist=${unauthDist.status}->${unauthDist.location}`
    );
  }

  {
    const distToAdmin = await httpGet("/admin/payments", distCookie);
    const headToPayments = await httpGet("/admin/payments", headCookie);
    const aboveToPayments = await httpGet("/admin/payments", aboveCookie);
    const adminToDist = await httpGet("/distributor/catalog", headCookie);
    const aboveToDist = await httpGet("/distributor/orders", aboveCookie);

    const distBlocked =
      (distToAdmin.status === 307 || distToAdmin.status === 302) &&
      distToAdmin.location.includes("/distributor");
    const headHasConfirmUi =
      /Confirm payment|name="order_id"|confirmOrderPayment/i.test(
        headToPayments.text
      );
    const aboveHasConfirmUi =
      /Confirm payment|name="order_id"|confirmOrderPayment/i.test(
        aboveToPayments.text
      );
    const headCannotConfirmUi = !headHasConfirmUi;
    const adminBlockedFromDist =
      (adminToDist.status === 307 || adminToDist.status === 302) &&
      adminToDist.location.includes("/admin");
    const aboveBlockedFromDist =
      (aboveToDist.status === 307 || aboveToDist.status === 302) &&
      aboveToDist.location.includes("/admin");

    // Role permission helpers
    const helpersOk =
      canConfirmPayments(above) === true &&
      canConfirmPayments(head) === false &&
      canConfirmPayments(dist) === false &&
      isAdminRole(head.role) &&
      isAdminRole(above.role) &&
      !isAdminRole(dist.role);

    record(
      "T07",
      "Access",
      "Cross-role admin functions blocked",
      distBlocked &&
        headCannotConfirmUi &&
        aboveHasConfirmUi &&
        adminBlockedFromDist &&
        aboveBlockedFromDist &&
        helpersOk,
      `dist->admin=${distToAdmin.location}; headConfirmUi=${headHasConfirmUi}; aboveConfirmUi=${aboveHasConfirmUi}; helpersOk=${helpersOk}`
    );

    record(
      "T19",
      "Head",
      "Head Admin cannot access Abovehead-only payment confirmation",
      headCannotConfirmUi && !canConfirmPayments(head),
      `HTTP ${headToPayments.status}; confirmUi=${headHasConfirmUi}; canConfirm=${canConfirmPayments(head)}`
    );

    record(
      "T14",
      "Distributor",
      "Distributor cannot access payment confirmation / admin",
      distBlocked && !canConfirmPayments(dist),
      `loc=${distToAdmin.location}`
    );

    record(
      "T25",
      "AboveHead",
      "Abovehead has administrative + payment access",
      canConfirmPayments(above) && isAboveHead(above),
      `role=${above.role} isAboveHead=${isAboveHead(above)}`
    );
  }

  // ---------- B. Distributor catalog & order ----------
  const products = await listProducts({ activeOnly: true });
  record(
    "T08",
    "Distributor",
    "Distributor can view available products",
    products.length > 0,
    `${products.length} active products`
  );

  // Build a cart totaling ~10000 if possible, else use whatever we can
  const stocked = products
    .filter((p) => p.stock_qty > 0 && p.price > 0)
    .sort((a, b) => b.price - a.price);

  let targetTotal = 10000;
  const cart: { product_id: string; quantity: number; unit: number; name: string }[] = [];
  let running = 0;

  for (const p of stocked) {
    if (running >= targetTotal) break;
    const need = targetTotal - running;
    const qtyAfford = Math.max(1, Math.min(p.stock_qty, Math.ceil(need / p.price)));
    const qty = Math.min(qtyAfford, p.stock_qty, 20);
    if (qty <= 0) continue;
    cart.push({
      product_id: p.id,
      quantity: qty,
      unit: p.price,
      name: p.name,
    });
    running = roundMoney(running + p.price * qty);
    if (cart.length >= 5) break;
  }

  // If still far from 10k, add more of cheapest high-stock item
  if (running < 8000) {
    const filler = stocked.find((p) => p.stock_qty >= 50) || stocked[0];
    if (filler) {
      const more = Math.min(
        filler.stock_qty - (cart.find((c) => c.product_id === filler.id)?.quantity || 0),
        Math.ceil((10000 - running) / filler.price)
      );
      if (more > 0) {
        const existing = cart.find((c) => c.product_id === filler.id);
        if (existing) {
          existing.quantity += more;
        } else {
          cart.push({
            product_id: filler.id,
            quantity: more,
            unit: filler.price,
            name: filler.name,
          });
        }
        running = roundMoney(
          cart.reduce((s, c) => s + c.unit * c.quantity, 0)
        );
      }
    }
  }

  const expectedTotal = roundMoney(
    cart.reduce((s, c) => s + c.unit * c.quantity, 0)
  );

  let orderId = "";
  let orderNumber = "";
  let orderTotal = 0;

  try {
    const order = await placeOrder(
      dist.id,
      cart.map((c) => ({ product_id: c.product_id, quantity: c.quantity })),
      "COMPREHENSIVE_TEST partial-pay scenario"
    );
    orderId = String(order.id);
    orderNumber = String(order.order_number);
    orderTotal = Number(order.total_amount);
    record(
      "T09",
      "Distributor",
      "Distributor can place an order",
      Boolean(orderId && orderNumber),
      `${orderNumber} id=${orderId}`
    );
  } catch (e) {
    record(
      "T09",
      "Distributor",
      "Distributor can place an order",
      false,
      e instanceof Error ? e.message : String(e)
    );
  }

  record(
    "T10",
    "Distributor",
    "Order total calculated correctly",
    approxEqual(orderTotal, expectedTotal),
    `expected=${expectedTotal} actual=${orderTotal} items=${cart.length}`
  );

  {
    const fresh = await getOrder(orderId);
    const paid = Number(fresh?.amount_paid ?? -1);
    const balance = orderBalanceDue({
      total_amount: Number(fresh?.total_amount ?? 0),
      amount_paid: paid,
    });
    record(
      "T11",
      "Distributor",
      "Received payment amount displayed correctly (initial 0)",
      paid === 0,
      `amount_paid=${paid}`
    );
    record(
      "T12",
      "Distributor",
      "Remaining balance equals order total initially",
      approxEqual(balance, orderTotal),
      `balance=${balance} total=${orderTotal}`
    );
  }

  {
    const ownOrders = await listOrders({ distributorId: dist.id });
    const found = ownOrders.some((o) => String(o.id) === orderId);
    record(
      "T13",
      "Distributor",
      "Distributor can view previous / own orders",
      found && ownOrders.length > 0,
      `orders=${ownOrders.length} foundNew=${found}`
    );
  }

  // ---------- C/D. Head & Abovehead visibility before payment ----------
  {
    const headOrders = await listOrders({ headId: head.id });
    const visible = headOrders.some((o) => String(o.id) === orderId);
    record(
      "T15",
      "Head",
      "Head Admin sees orders from assigned distributors",
      visible,
      `headOrders=${headOrders.length} visible=${visible}`
    );

    const headScope = await getReceivablesSummary({ headId: head.id });
    const dealerRow = (await getDealerReceivables({ headId: head.id })).find(
      (d) => d.distributorId === dist.id
    );
    const distStats = await getDistributorPaymentStats(dist.id);

    // Receivable for this order alone is orderTotal (amount_paid=0); aggregate may include older orders
    const pass =
      headScope.totalOutstanding >= orderTotal - 0.02 &&
      (dealerRow?.totalOutstanding ?? 0) >= orderTotal - 0.02 &&
      distStats.totalOutstanding >= orderTotal - 0.02;

    record(
      "T16",
      "Head",
      "Receivable / outstanding includes new order",
      pass,
      `headOutstanding=${headScope.totalOutstanding} dealer=${dealerRow?.totalOutstanding} distStats=${distStats.totalOutstanding}`
    );

    record(
      "T20",
      "Head",
      "Head sees correct distributor and order info",
      visible && Boolean(dealerRow),
      `dealer=${dealerRow?.distributorName} login=${dealerRow?.loginName}`
    );
  }

  {
    const allOrders = await listOrders({});
    const visible = allOrders.some((o) => String(o.id) === orderId);
    const summary = await getReceivablesSummary();
    record(
      "T21",
      "AboveHead",
      "Abovehead can view all relevant orders",
      visible,
      `allOrders=${allOrders.length}`
    );
    record(
      "T22",
      "AboveHead",
      "System receivables include outstanding",
      summary.totalOutstanding >= orderTotal - 0.02,
      `outstanding=${summary.totalOutstanding}`
    );
  }

  // Snapshot outstanding before payments for cross-role consistency
  const beforeDist = await getDistributorPaymentStats(dist.id);
  const beforeHead = await getReceivablesSummary({ headId: head.id });
  const beforeAll = await getReceivablesSummary();

  // ---------- E. Payment scenarios on dedicated orders ----------
  // Scenario: partial ₹4000 on main ~10000 order (or proportional if total differs)
  const firstPay = roundMoney(Math.min(4000, Math.max(1, orderTotal * 0.4)));
  let afterFirstPaid = 0;
  let afterFirstBalance = orderTotal;

  try {
    const result = await confirmPayment({
      orderId,
      amount: firstPay,
      note: "TEST partial 1",
      actor: above,
    });
    afterFirstPaid = result.amount_paid;
    afterFirstBalance = result.balance_due;
    record(
      "T17",
      "Head/Pay",
      "Payment confirmation works (Abovehead)",
      result.payment_status === "partial" || result.payment_status === "paid",
      `paid=${result.amount_paid} bal=${result.balance_due} status=${result.payment_status}`
    );
    record(
      "T23",
      "AboveHead",
      "Payment confirmation per permission design (Abovehead only)",
      true,
      `confirmed ₹${firstPay}`
    );
    record(
      "T18",
      "Head/Pay",
      "Confirming payment updates outstanding balance",
      approxEqual(result.balance_due, orderTotal - firstPay) &&
        approxEqual(result.amount_paid, firstPay),
      `bal=${result.balance_due} expected=${orderTotal - firstPay}`
    );
  } catch (e) {
    record(
      "T17",
      "Head/Pay",
      "Payment confirmation works (Abovehead)",
      false,
      e instanceof Error ? e.message : String(e)
    );
    record(
      "T23",
      "AboveHead",
      "Payment confirmation per permission design",
      false,
      e instanceof Error ? e.message : String(e)
    );
    record(
      "T18",
      "Head/Pay",
      "Confirming payment updates outstanding balance",
      false,
      "skipped due to confirm failure"
    );
  }

  // Head cannot confirm (permission)
  {
    let blocked = false;
    let msg = "";
    try {
      await confirmPayment({
        orderId,
        amount: 1,
        note: "HEAD should fail",
        actor: head,
      });
    } catch (e) {
      blocked = true;
      msg = e instanceof Error ? e.message : String(e);
    }
    record(
      "T17b",
      "Head/Pay",
      "Head Admin confirmPayment rejected by design",
      blocked && /Above Head/i.test(msg),
      msg
    );
  }

  // Cross-role outstanding after first payment
  {
    const distStats = await getDistributorPaymentStats(dist.id);
    const headSum = await getReceivablesSummary({ headId: head.id });
    const allSum = await getReceivablesSummary();
    const order = await getOrder(orderId);
    const bal = orderBalanceDue({
      total_amount: Number(order?.total_amount ?? 0),
      amount_paid: Number(order?.amount_paid ?? 0),
    });

    const deltaDist = roundMoney(beforeDist.totalOutstanding - distStats.totalOutstanding);
    const deltaHead = roundMoney(beforeHead.totalOutstanding - headSum.totalOutstanding);
    const deltaAll = roundMoney(beforeAll.totalOutstanding - allSum.totalOutstanding);

    record(
      "T24",
      "AboveHead",
      "Payment updates reflected across aggregates",
      approxEqual(deltaDist, firstPay) &&
        approxEqual(deltaHead, firstPay) &&
        approxEqual(deltaAll, firstPay) &&
        approxEqual(bal, afterFirstBalance),
      `Δdist=${deltaDist} Δhead=${deltaHead} Δall=${deltaAll} orderBal=${bal}`
    );

    record(
      "T27",
      "Payment",
      "Partial payment",
      approxEqual(bal, orderTotal - firstPay) &&
        String(order?.payment_status) === "partial",
      `paid=${order?.amount_paid} bal=${bal} status=${order?.payment_status}`
    );

    record(
      "T33",
      "Payment",
      "Totals/outstanding consistent across three roles",
      approxEqual(deltaDist, firstPay) &&
        approxEqual(deltaHead, firstPay) &&
        approxEqual(deltaAll, firstPay),
      `same delta ${firstPay}`
    );
  }

  // Create helper orders for remaining payment edge cases
  async function placeSmallOrder(label: string, qty = 1) {
    const p =
      stocked.find((x) => x.stock_qty >= qty && x.price >= 10) || stocked[0];
    if (!p) throw new Error("No product for " + label);
    const o = await placeOrder(
      dist.id,
      [{ product_id: p.id, quantity: Math.min(qty, p.stock_qty) }],
      `COMPREHENSIVE_TEST ${label}`
    );
    return {
      id: String(o.id),
      number: String(o.order_number),
      total: Number(o.total_amount),
      product: p,
    };
  }

  // Full payment
  {
    try {
      const o = await placeSmallOrder("full-pay", 2);
      const res = await confirmPayment({
        orderId: o.id,
        amount: o.total,
        note: "full",
        actor: above,
      });
      const fresh = await getOrder(o.id);
      record(
        "T26",
        "Payment",
        "Full payment",
        res.payment_status === "paid" &&
          approxEqual(res.balance_due, 0) &&
          String(fresh?.payment_status) === "paid",
        `${o.number} total=${o.total} status=${res.payment_status}`
      );
    } catch (e) {
      record(
        "T26",
        "Payment",
        "Full payment",
        false,
        e instanceof Error ? e.message : String(e)
      );
    }
  }

  // Zero payment
  {
    try {
      const o = await placeSmallOrder("zero-pay", 1);
      let blocked = false;
      let msg = "";
      try {
        await confirmPayment({
          orderId: o.id,
          amount: 0,
          note: "zero",
          actor: above,
        });
      } catch (e) {
        blocked = true;
        msg = e instanceof Error ? e.message : String(e);
      }
      const fresh = await getOrder(o.id);
      record(
        "T28",
        "Payment",
        "Zero payment rejected",
        blocked && Number(fresh?.amount_paid ?? 0) === 0,
        msg || "not blocked"
      );
    } catch (e) {
      record(
        "T28",
        "Payment",
        "Zero payment rejected",
        false,
        e instanceof Error ? e.message : String(e)
      );
    }
  }

  // Multiple partials
  {
    try {
      const o = await placeSmallOrder("multi-partial", 3);
      const p1 = roundMoney(o.total / 3);
      const p2 = roundMoney(o.total / 3);
      const r1 = await confirmPayment({
        orderId: o.id,
        amount: p1,
        note: "p1",
        actor: above,
      });
      const r2 = await confirmPayment({
        orderId: o.id,
        amount: p2,
        note: "p2",
        actor: above,
      });
      const rem = roundMoney(o.total - p1 - p2);
      const r3 =
        rem > 0
          ? await confirmPayment({
              orderId: o.id,
              amount: rem,
              note: "p3",
              actor: above,
            })
          : r2;
      const payments = await listPaymentsForOrder(o.id);
      const fresh = await getOrder(o.id);
      record(
        "T29",
        "Payment",
        "Multiple partial payments",
        payments.length >= 2 &&
          String(fresh?.payment_status) === "paid" &&
          approxEqual(Number(fresh?.amount_paid ?? 0), o.total) &&
          approxEqual(r3.balance_due, 0),
        `payments=${payments.length} status=${fresh?.payment_status} paid=${fresh?.amount_paid}`
      );
    } catch (e) {
      record(
        "T29",
        "Payment",
        "Multiple partial payments",
        false,
        e instanceof Error ? e.message : String(e)
      );
    }
  }

  // Overpayment
  {
    try {
      const o = await placeSmallOrder("overpay", 1);
      let blocked = false;
      let msg = "";
      try {
        await confirmPayment({
          orderId: o.id,
          amount: roundMoney(o.total + 100),
          note: "over",
          actor: above,
        });
      } catch (e) {
        blocked = true;
        msg = e instanceof Error ? e.message : String(e);
      }
      const fresh = await getOrder(o.id);
      record(
        "T30",
        "Payment",
        "Payment greater than outstanding rejected",
        blocked && Number(fresh?.amount_paid ?? 0) === 0,
        msg
      );
    } catch (e) {
      record(
        "T30",
        "Payment",
        "Payment greater than outstanding rejected",
        false,
        e instanceof Error ? e.message : String(e)
      );
    }
  }

  // Negative balances not generated
  {
    const order = await getOrder(orderId);
    const bal = orderBalanceDue({
      total_amount: Number(order?.total_amount ?? 0),
      amount_paid: Number(order?.amount_paid ?? 0),
    });
    const derived = derivePaymentStatus(
      Number(order?.total_amount ?? 0),
      Number(order?.amount_paid ?? 0)
    );
    // Attempt exact remaining then overpay
    let overBlocked = false;
    if (bal > 0) {
      await confirmPayment({
        orderId,
        amount: bal,
        note: "clear remainder",
        actor: above,
      });
      try {
        await confirmPayment({
          orderId,
          amount: 1,
          note: "should fail fully paid",
          actor: above,
        });
      } catch {
        overBlocked = true;
      }
    } else {
      overBlocked = true;
    }
    const after = await getOrder(orderId);
    const balAfter = orderBalanceDue({
      total_amount: Number(after?.total_amount ?? 0),
      amount_paid: Number(after?.amount_paid ?? 0),
    });
    record(
      "T31",
      "Payment",
      "Negative balances not generated",
      bal >= 0 && balAfter === 0 && overBlocked && Number(after?.amount_paid ?? 0) <= Number(after?.total_amount ?? 0) + 0.009,
      `balBeforeClear=${bal} derived=${derived} balAfter=${balAfter} overBlocked=${overBlocked}`
    );
  }

  // Duplicate / double full payment prevented
  {
    try {
      const o = await placeSmallOrder("dup-pay", 1);
      await confirmPayment({
        orderId: o.id,
        amount: o.total,
        note: "first",
        actor: above,
      });
      let blocked = false;
      let msg = "";
      try {
        await confirmPayment({
          orderId: o.id,
          amount: o.total,
          note: "duplicate",
          actor: above,
        });
      } catch (e) {
        blocked = true;
        msg = e instanceof Error ? e.message : String(e);
      }
      const payments = await listPaymentsForOrder(o.id);
      record(
        "T32",
        "Payment",
        "Duplicate full payment submission prevented",
        blocked && payments.length === 1,
        `${msg}; paymentRows=${payments.length}`
      );
    } catch (e) {
      record(
        "T32",
        "Payment",
        "Duplicate full payment submission prevented",
        false,
        e instanceof Error ? e.message : String(e)
      );
    }
  }

  // ---------- F. End-to-end consistency + HTTP persistence ----------
  {
    // Place dedicated consistency order
    const o = await placeSmallOrder("e2e-consistency", 2);
    const pay = roundMoney(Math.min(o.total / 2, o.total));

    const distBefore = await getDistributorPaymentStats(dist.id);
    const headBefore = await getReceivablesSummary({ headId: head.id });
    const allBefore = await getReceivablesSummary();

    await confirmPayment({
      orderId: o.id,
      amount: pay,
      note: "e2e",
      actor: above,
    });

    const distAfter = await getDistributorPaymentStats(dist.id);
    const headAfter = await getReceivablesSummary({ headId: head.id });
    const allAfter = await getReceivablesSummary();
    const order = await getOrder(o.id);
    const bal = orderBalanceDue({
      total_amount: Number(order?.total_amount ?? 0),
      amount_paid: Number(order?.amount_paid ?? 0),
    });

    record(
      "T34",
      "Consistency",
      "Order placed by distributor visible to Head",
      (await listOrders({ headId: head.id })).some((x) => String(x.id) === o.id),
      o.number
    );
    record(
      "T35",
      "Consistency",
      "Same order visible to Abovehead",
      (await listOrders({})).some((x) => String(x.id) === o.id),
      o.number
    );
    record(
      "T36",
      "Consistency",
      "Payment confirmed by authorized Abovehead",
      Number(order?.amount_paid ?? 0) === pay,
      `paid=${order?.amount_paid}`
    );
    record(
      "T37",
      "Consistency",
      "Updated payment/outstanding reflected in all accounts",
      approxEqual(distBefore.totalOutstanding - distAfter.totalOutstanding, pay) &&
        approxEqual(headBefore.totalOutstanding - headAfter.totalOutstanding, pay) &&
        approxEqual(allBefore.totalOutstanding - allAfter.totalOutstanding, pay) &&
        approxEqual(bal, o.total - pay),
      `bal=${bal} Δ=${pay}`
    );

    // HTTP page persistence (refresh)
    const distPage1 = await httpGet("/distributor/orders", distCookie);
    const distPage2 = await httpGet("/distributor/orders", distCookie);
    const headPage1 = await httpGet("/admin/receivables", headCookie);
    const headPage2 = await httpGet("/admin/receivables", headCookie);
    const abovePage1 = await httpGet("/admin/receivables", aboveCookie);
    const abovePage2 = await httpGet("/admin/payments", aboveCookie);

    const pagesOk =
      distPage1.status === 200 &&
      distPage2.status === 200 &&
      headPage1.status === 200 &&
      headPage2.status === 200 &&
      abovePage1.status === 200 &&
      abovePage2.status === 200;

    // Re-query DB after "refresh"
    const orderAgain = await getOrder(o.id);
    record(
      "T38",
      "Consistency",
      "Refresh: pages load and data persists",
      pagesOk &&
        approxEqual(Number(orderAgain?.amount_paid ?? 0), pay),
      `pagesOk=${pagesOk} amount_paid=${orderAgain?.amount_paid}`
    );

    // Logout / login simulation: new cookies, same data
    const dist2 = await findUserByLogin("dist1");
    const head2 = await findUserByLogin("riyaz");
    const above2 = await findUserByLogin("riyazadmin");
    if (dist2 && head2 && above2) {
      const c1 = await mintCookie(dist2);
      const c2 = await mintCookie(head2);
      const c3 = await mintCookie(above2);
      const p1 = await httpGet(`/distributor/orders`, c1);
      const p2 = await httpGet(`/admin/orders`, c2);
      const p3 = await httpGet(`/admin/payments`, c3);
      const stats = await getDistributorPaymentStats(dist2.id);
      const orderCheck = await getOrder(o.id);
      record(
        "T39",
        "Consistency",
        "Re-login shows latest payment data",
        p1.status === 200 &&
          p2.status === 200 &&
          p3.status === 200 &&
          approxEqual(Number(orderCheck?.amount_paid ?? 0), pay) &&
          stats.totalOutstanding >= 0,
        `paid=${orderCheck?.amount_paid} outstanding=${stats.totalOutstanding}`
      );
    } else {
      record("T39", "Consistency", "Re-login shows latest payment data", false, "users missing");
    }
  }

  // Example scenario report (~10k / 4k / 6k) if our main order was in that ballpark
  {
    // Recreate explicit 10k-style verification using a fresh synthetic check via raw client math
    // (order may already be fully paid from T31). Place new order targeting ~10000.
    let scenarioPass = false;
    let detail = "";
    try {
      // Find products to approach 10000
      let total = 0;
      const items: { product_id: string; quantity: number }[] = [];
      const refreshed = await listProducts({ activeOnly: true });
      const avail = refreshed.filter((p) => p.stock_qty > 0 && p.price > 0);
      for (const p of avail) {
        if (total >= 10000) break;
        const qty = Math.min(
          p.stock_qty,
          Math.max(1, Math.ceil((10000 - total) / p.price))
        );
        items.push({ product_id: p.id, quantity: qty });
        total = roundMoney(total + p.price * qty);
        if (items.length >= 8) break;
      }
      const o = await placeOrder(dist.id, items, "COMPREHENSIVE_TEST 10k scenario");
      const t = Number(o.total_amount);
      const pay = roundMoney(Math.min(4000, t));
      await confirmPayment({
        orderId: String(o.id),
        amount: pay,
        note: "scenario 4k",
        actor: above,
      });
      const fresh = await getOrder(String(o.id));
      const bal = orderBalanceDue({
        total_amount: Number(fresh?.total_amount ?? 0),
        amount_paid: Number(fresh?.amount_paid ?? 0),
      });
      const expectedBal = roundMoney(t - pay);
      const distStats = await getDistributorPaymentStats(dist.id);
      const headSum = await getReceivablesSummary({ headId: head.id });
      const allSum = await getReceivablesSummary();

      scenarioPass =
        approxEqual(Number(fresh?.amount_paid ?? 0), pay) &&
        approxEqual(bal, expectedBal) &&
        distStats.totalOutstanding >= expectedBal - 0.02 &&
        headSum.totalOutstanding >= expectedBal - 0.02 &&
        allSum.totalOutstanding >= expectedBal - 0.02;

      detail = `total=${t} paid=${pay} bal=${bal} distOut>=${expectedBal} headOut=${headSum.totalOutstanding} allOut=${allSum.totalOutstanding}`;
    } catch (e) {
      detail = e instanceof Error ? e.message : String(e);
    }
    record(
      "T40",
      "Scenario",
      "₹ total / ₹4000 paid / remaining visible to all roles",
      scenarioPass,
      detail
    );
  }

  // Direct DB sanity: no negative outstanding in aggregates
  {
    const client = createClient({
      url: `file:${process.env.DATABASE_PATH}`,
    });
    const neg = await client.execute(
      `SELECT COUNT(*) AS c FROM orders
       WHERE status NOT IN ('rejected','cancelled')
         AND amount_paid > total_amount + 0.009`
    );
    const c = Number(neg.rows[0]?.c ?? 0);
    record(
      "T41",
      "Payment",
      "No orders with amount_paid > total_amount",
      c === 0,
      `violations=${c}`
    );
    client.close();
  }

  summarizeAndExit();
}

function summarizeAndExit() {
  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log("\n=== SUMMARY ===");
  console.log(`Total: ${results.length}  Passed: ${passed}  Failed: ${failed}`);
  if (failed) {
    console.log("\nFailures:");
    for (const r of results.filter((x) => !x.pass)) {
      console.log(` - ${r.id} [${r.area}] ${r.title}: ${r.detail}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
