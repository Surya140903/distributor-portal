import Link from "next/link";
import {
  Boxes,
  ClipboardList,
  PackageSearch,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHero } from "@/components/shared/page-hero";
import {
  countActiveProducts,
  countDistributors,
  countOpenStockRequests,
  countOrdersByStatus,
  listOrders,
  listProducts,
} from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function AdminDashboardPage() {
  await requireUser("HEAD");

  const productCount = await countActiveProducts();
  const distributorCount = await countDistributors();
  const pendingCount = await countOrdersByStatus("pending");
  const openRequests = await countOpenStockRequests();
  const recentOrders = (await listOrders()).slice(0, 8);
  const lowStockItems = (await listProducts({ activeOnly: true })).filter(
    (p) => p.stock_qty <= p.low_stock_threshold
  );

  const stats = [
    {
      label: "Active products",
      value: productCount,
      href: "/admin/inventory",
      icon: Boxes,
      tone: "",
    },
    {
      label: "Distributors",
      value: distributorCount,
      href: "/admin/distributors",
      icon: Users,
      tone: "stat-tile-ink",
    },
    {
      label: "Pending orders",
      value: pendingCount,
      href: "/admin/orders?status=pending",
      icon: ClipboardList,
      tone: "stat-tile-amber",
    },
    {
      label: "Open stock requests",
      value: openRequests,
      href: "/admin/stock-requests",
      icon: PackageSearch,
      tone: "",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHero
        title="Dashboard"
        subtitle="Inventory health, distributor activity, and orders that need your eye — all in one place."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} href={stat.href}>
              <Card
                className={`stat-tile ${stat.tone} ${
                  i === 1
                    ? "animate-rise-delay-1"
                    : i === 2
                      ? "animate-rise-delay-2"
                      : i === 3
                        ? "animate-rise-delay-3"
                        : "animate-rise"
                }`}
              >
                <div className="relative z-10 flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-500">{stat.label}</p>
                    <p className="mt-2 text-4xl font-semibold text-teal-950">
                      {stat.value}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="animate-rise">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent orders</h2>
            <Link
              href="/admin/orders"
              className="text-sm font-medium text-teal-700 hover:text-teal-900"
            >
              View all
            </Link>
          </div>
          <div className="space-y-2.5">
            {recentOrders.length === 0 ? (
              <p className="text-sm text-slate-500">No orders yet.</p>
            ) : (
              recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="list-row flex items-center justify-between rounded-2xl border border-slate-100 px-3.5 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {order.order_number}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.users?.full_name || "Distributor"} ·{" "}
                      {formatDateTime(order.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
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
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Low stock alerts</h2>
            <Link
              href="/admin/inventory"
              className="text-sm font-medium text-teal-700 hover:text-teal-900"
            >
              Manage
            </Link>
          </div>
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
                <div
                  key={product.id}
                  className="flex items-center justify-between rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50/40 px-3.5 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">{product.name}</p>
                    <p className="text-xs text-slate-500">{product.sku}</p>
                  </div>
                  <p className="rounded-xl bg-amber-200/70 px-2.5 py-1 text-sm font-bold text-amber-950">
                    {product.stock_qty} left
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
