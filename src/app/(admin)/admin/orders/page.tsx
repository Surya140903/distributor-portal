import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
import { OrdersExportButton } from "@/components/admin/orders-export-button";
import { listDistributors, listOrders } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";
import {
  ORDER_STATUS_LABELS,
  orderBalanceDue,
  type OrderStatus,
} from "@/lib/types";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    distributor?: string;
    q?: string;
  }>;
}) {
  const user = await requireAdmin();
  const params = await searchParams;
  const headScope = user.role === "HEAD" ? { headId: user.id } : {};

  let filtered = await listOrders({
    status: params.status,
    distributorId: params.distributor,
    ...headScope,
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

  const distributors = await listDistributors(
    user.role === "HEAD" ? { headId: user.id } : undefined
  );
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
      <PageHero
        title="Orders"
        subtitle="Review pending orders, accept or reject in full, then dispatch."
        action={
          filtered.length > 0 ? (
            <OrdersExportButton orders={filtered} />
          ) : null
        }
      />

      <Card>
        <form className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">
              Status
            </label>
            <Select name="status" defaultValue={params.status || ""}>
              <option value="">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {ORDER_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">
              Dealer
            </label>
            <Select
              name="distributor"
              defaultValue={params.distributor || ""}
            >
              <option value="">All dealers</option>
              {distributors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">
              Search
            </label>
            <Input
              name="q"
              defaultValue={params.q || ""}
              placeholder="SKU, product, order #"
            />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" className="flex-1">
              Apply filters
            </Button>
            {(params.status || params.distributor || params.q) && (
              <Link
                href="/admin/orders"
                className="inline-flex items-center justify-center rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Clear
              </Link>
            )}
          </div>
        </form>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No orders match"
          description="Try clearing filters or wait for dealers to place orders."
          icon={ClipboardList}
        />
      ) : (
        <div className="overflow-hidden rounded-[1.35rem] border border-[var(--line)] bg-white/92 shadow-[var(--shadow)]">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gradient-to-r from-teal-50 to-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3.5 font-medium">Order</th>
                  <th className="px-4 py-3.5 font-medium">Dealer</th>
                  <th className="px-4 py-3.5 font-medium">Date</th>
                  <th className="px-4 py-3.5 font-medium">Items</th>
                  <th className="px-4 py-3.5 font-medium">Total</th>
                  <th className="px-4 py-3.5 font-medium">Payment</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const closed = ["rejected", "cancelled"].includes(
                    order.status
                  );
                  return (
                    <tr
                      key={order.id}
                      className={`border-t border-slate-100 transition hover:bg-teal-50/40 ${
                        order.status === "pending" ? "bg-amber-50/40" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-semibold text-teal-700 hover:text-teal-900"
                        >
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {order.users?.full_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {order.users?.phone_number}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        {formatDateTime(order.created_at)}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-slate-600">
                        {order.order_items
                          ?.map((i) => `${i.product_name} ×${i.quantity}`)
                          .join(", ")}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        {formatINR(order.total_amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        {closed ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <div className="space-y-1">
                            <PaymentStatusBadge status={order.payment_status} />
                            <p className="text-xs text-amber-800">
                              Due {formatINR(orderBalanceDue(order))}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
