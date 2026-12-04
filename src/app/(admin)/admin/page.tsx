import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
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

  const productCount = countActiveProducts();
  const distributorCount = countDistributors();
  const pendingCount = countOrdersByStatus("pending");
  const openRequests = countOpenStockRequests();
  const recentOrders = listOrders().slice(0, 8);
  const lowStockItems = listProducts({ activeOnly: true }).filter(
    (p) => p.stock_qty <= p.low_stock_threshold
  );

  const stats = [
    { label: "Active products", value: productCount, href: "/admin/inventory" },
    { label: "Distributors", value: distributorCount, href: "/admin/distributors" },
    { label: "Pending orders", value: pendingCount, href: "/admin/orders?status=pending" },
    { label: "Open stock requests", value: openRequests, href: "/admin/stock-requests" },
  ];

  return (
    <div className="space-y-8">
      <div className="animate-rise">
        <h1 className="text-3xl font-semibold text-slate-900 md:text-4xl">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Inventory, distributors, and order overview at a glance.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, i) => (
          <Link key={stat.label} href={stat.href}>
            <Card
              className={`stat-tile transition hover:-translate-y-0.5 hover:border-teal-300 ${
                i === 1
                  ? "animate-rise-delay-1"
                  : i >= 2
                    ? "animate-rise-delay-2"
                    : "animate-rise"
              }`}
            >
              <p className="text-sm text-slate-500">{stat.label}</p>
              <p className="mt-2 text-3xl font-semibold text-teal-900">
                {stat.value}
              </p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm text-teal-700">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {recentOrders.length === 0 ? (
              <p className="text-sm text-slate-500">No orders yet.</p>
            ) : (
              recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-3 hover:bg-slate-50"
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
                    <p className="mt-1 text-sm font-medium">
                      {formatINR(order.total_amount)}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Low stock alerts</h2>
            <Link href="/admin/inventory" className="text-sm text-teal-700">
              Manage
            </Link>
          </div>
          <div className="space-y-3">
            {lowStockItems.length === 0 ? (
              <p className="text-sm text-slate-500">All products are healthy.</p>
            ) : (
              lowStockItems.slice(0, 8).map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">{product.name}</p>
                    <p className="text-xs text-slate-500">{product.sku}</p>
                  </div>
                  <p className="text-sm font-semibold text-amber-800">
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
