import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  PackageSearch,
  Truck,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHero } from "@/components/shared/page-hero";
import { SectionHeader } from "@/components/shared/section-header";
import {
  getAdminDashboardStats,
  listOrders,
  listProducts,
} from "@/lib/db/queries";
import { getReceivablesSummary } from "@/lib/db/payments";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function AdminDashboardPage() {
  const user = await requireAdmin();
  const headScope = user.role === "HEAD" ? { headId: user.id } : undefined;

  const stats = await getAdminDashboardStats();
  const receivables = await getReceivablesSummary(headScope);
  const recentOrders = (
    await listOrders(user.role === "HEAD" ? { headId: user.id } : undefined)
  ).slice(0, 8);
  const pendingOrders = (
    await listOrders({
      status: "pending",
      ...(user.role === "HEAD" ? { headId: user.id } : {}),
    })
  ).slice(0, 6);
  const lowStockItems = (await listProducts({ activeOnly: true })).filter(
    (p) => p.stock_qty <= p.low_stock_threshold
  );

  const openPayments =
    receivables.pendingCount + receivables.partialCount;

  const primaryStats = [
    {
      label: "Active products",
      value: stats.productCount,
      href: "/admin/inventory",
      icon: Boxes,
      tone: "",
    },
    {
      label: "Dealers",
      value: stats.distributorCount,
      href: "/admin/distributors",
      icon: Users,
      tone: "stat-tile-ink",
    },
    {
      label: "Pending orders",
      value: stats.pendingCount,
      href: "/admin/orders?status=pending",
      icon: ClipboardList,
      tone: "stat-tile-amber",
    },
    {
      label: "Open stock asks",
      value: stats.openRequests,
      href: "/admin/stock-requests",
      icon: PackageSearch,
      tone: "",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHero
        title="Dashboard"
        subtitle="Inventory health, dealer activity, and orders that need your eye — all in one place."
        action={
          stats.pendingCount > 0 ? (
            <Link
              href="/admin/orders?status=pending"
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-bold text-slate-900 shadow-lg shadow-black/10 transition hover:bg-amber-200"
            >
              {stats.pendingCount} pending · Review
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {primaryStats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} href={stat.href} className="block">
              <Card
                className={`stat-tile h-full ${stat.tone} ${
                  i === 1
                    ? "animate-rise-delay-1"
                    : i === 2
                      ? "animate-rise-delay-2"
                      : i === 3
                        ? "animate-rise-delay-3"
                        : "animate-rise"
                }`}
              >
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-500">{stat.label}</p>
                    <p className="mt-2 text-4xl font-semibold tracking-tight text-teal-950">
                      {stat.value}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="animate-rise">
          <p className="text-sm text-slate-500">Pending order value</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-amber-800">
            {formatINR(stats.pendingValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Awaiting accept or reject
          </p>
        </Card>
        <Card className="animate-rise-delay-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">In fulfillment</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-teal-950">
                {stats.inPipeline}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Accepted + dispatched
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Truck className="h-5 w-5" />
            </span>
          </div>
        </Card>
        <Card className="animate-rise-delay-2">
          <p className="text-sm text-slate-500">Delivered value</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-emerald-800">
            {formatINR(stats.fulfilledValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.deliveredCount} completed orders
          </p>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/admin/receivables" className="block">
          <Card className="list-row animate-rise h-full">
            <p className="text-sm text-slate-500">Receivables · order value</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-teal-950">
              {formatINR(receivables.totalOrderValue)}
            </p>
          </Card>
        </Link>
        <Link href="/admin/receivables" className="block">
          <Card className="list-row animate-rise-delay-1 h-full">
            <p className="text-sm text-slate-500">Amount received</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-emerald-800">
              {formatINR(receivables.totalReceived)}
            </p>
          </Card>
        </Link>
        <Link
          href={
            user.is_above_head || user.role === "ABOVE_HEAD"
              ? "/admin/payments"
              : "/admin/receivables"
          }
          className="block"
        >
          <Card className="list-row animate-rise-delay-2 stat-tile-amber h-full">
            <p className="text-sm text-slate-500">Outstanding dues</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-amber-950">
              {formatINR(receivables.totalOutstanding)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {openPayments} open payment{openPayments === 1 ? "" : "s"}
            </p>
          </Card>
        </Link>
      </div>

      {pendingOrders.length > 0 ? (
        <Card className="animate-rise border-amber-200/80 bg-gradient-to-br from-amber-50/80 to-white">
          <SectionHeader
            title="Action queue"
            description="Pending orders ready for accept or reject"
            action={
              <Link
                href="/admin/orders?status=pending"
                className="text-sm font-medium text-teal-700 transition hover:text-teal-900"
              >
                See all pending
              </Link>
            }
          />
          <div className="space-y-2.5">
            {pendingOrders.map((order) => (
              <Link
                key={order.id}
                href={`/admin/orders/${order.id}`}
                className="list-row flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-white/90 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">
                    {order.order_number}
                  </p>
                  <p className="text-xs text-slate-500">
                    {order.users?.full_name || "Dealer"}
                    {order.users?.phone_number
                      ? ` · ${order.users.phone_number}`
                      : ""}{" "}
                    · {formatDateTime(order.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="font-semibold text-slate-900">
                    {formatINR(order.total_amount)}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm">
                    Review
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="animate-rise">
          <SectionHeader
            title="Recent orders"
            action={
              <Link
                href="/admin/orders"
                className="text-sm font-medium text-teal-700 transition hover:text-teal-900"
              >
                View all
              </Link>
            }
          />
          <div className="space-y-2.5">
            {recentOrders.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                No orders yet.
              </p>
            ) : (
              recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="list-row flex items-center justify-between gap-3 rounded-2xl border border-slate-100 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      {order.order_number}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.users?.full_name || "Dealer"} ·{" "}
                      {formatDateTime(order.created_at)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge status={order.status} />
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatINR(order.total_amount)}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="animate-rise-delay-1">
          <SectionHeader
            title="Low stock alerts"
            description={
              stats.lowStockCount
                ? `${stats.lowStockCount} product${stats.lowStockCount === 1 ? "" : "s"} below threshold`
                : "All active products above threshold"
            }
            action={
              <Link
                href="/admin/inventory"
                className="text-sm font-medium text-teal-700 transition hover:text-teal-900"
              >
                Manage
              </Link>
            }
          />
          <div className="space-y-2.5">
            {lowStockItems.length === 0 ? (
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-8 text-center">
                <p className="font-medium text-emerald-900">All clear</p>
                <p className="mt-1 text-sm text-emerald-700/80">
                  Every active product is above its threshold.
                </p>
              </div>
            ) : (
              lowStockItems.slice(0, 8).map((product) => (
                <Link
                  key={product.id}
                  href={`/admin/inventory?highlight=${product.id}`}
                  className="list-row flex items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50/40 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {product.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      {product.sku}
                    </p>
                  </div>
                  <p className="shrink-0 rounded-xl bg-amber-200/70 px-2.5 py-1 text-sm font-bold text-amber-950">
                    {product.stock_qty} left
                  </p>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
