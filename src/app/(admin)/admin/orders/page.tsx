import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { listDistributors, listOrders } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";
import type { OrderStatus } from "@/lib/types";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    distributor?: string;
    q?: string;
  }>;
}) {
  await requireUser("HEAD");
  const params = await searchParams;

  let filtered = await listOrders({
    status: params.status,
    distributorId: params.distributor,
  });

  if (params.q) {
    const q = params.q.toLowerCase();
    filtered = filtered.filter(
      (o) =>
        o.order_number.toLowerCase().includes(q) ||
        o.users?.full_name?.toLowerCase().includes(q) ||
        o.order_items?.some(
          (i) =>
            i.product_name.toLowerCase().includes(q) ||
            i.product_sku.toLowerCase().includes(q)
        )
    );
  }

  const distributors = await listDistributors();
  const statuses: OrderStatus[] = [
    "pending",
    "accepted",
    "dispatched",
    "delivered",
    "rejected",
    "cancelled",
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Orders</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review pending orders, accept or reject in full, then dispatch.
        </p>
      </div>

      <Card>
        <form className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs text-slate-500">Status</label>
            <select
              name="status"
              defaultValue={params.status || ""}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-500">
              Distributor
            </label>
            <select
              name="distributor"
              defaultValue={params.distributor || ""}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All</option>
              {distributors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-500">
              Search product / order
            </label>
            <input
              name="q"
              defaultValue={params.q || ""}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="SKU, product, order #"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white"
            >
              Filter
            </button>
          </div>
        </form>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No orders match" description="Try clearing filters." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Distributor</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="font-medium text-teal-700"
                    >
                      {order.order_number}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div>{order.users?.full_name}</div>
                    <div className="text-xs text-slate-500">
                      {order.users?.phone_number}
                    </div>
                  </td>
                  <td className="px-4 py-3">{formatDateTime(order.created_at)}</td>
                  <td className="px-4 py-3">
                    {order.order_items
                      ?.map((i) => `${i.product_name} ×${i.quantity}`)
                      .join(", ")}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {formatINR(order.total_amount)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={order.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
