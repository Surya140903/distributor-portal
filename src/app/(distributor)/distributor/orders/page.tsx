import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
import { listOrders } from "@/lib/db/queries";
import { getDistributorPaymentStats } from "@/lib/db/payments";
import { orderBalanceDue } from "@/lib/types";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function DistributorOrdersPage() {
  const user = await requireUser("DISTRIBUTOR");
  const [orders, paymentStats] = await Promise.all([
    listOrders({ distributorId: user.id }),
    getDistributorPaymentStats(user.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHero
        title="My orders"
        subtitle="Track fulfillment and outstanding payment balances for each order."
        action={
          <Link
            href="/distributor/catalog"
            className="inline-flex items-center rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
          >
            New order
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="animate-rise">
          <p className="text-sm text-slate-500">Order value</p>
          <p className="mt-2 text-2xl font-semibold text-teal-950">
            {formatINR(paymentStats.totalOrderValue)}
          </p>
        </Card>
        <Card className="animate-rise-delay-1">
          <p className="text-sm text-slate-500">Amount paid</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-800">
            {formatINR(paymentStats.totalReceived)}
          </p>
        </Card>
        <Card className="animate-rise-delay-2 stat-tile-amber">
          <p className="text-sm text-slate-500">Balance due</p>
          <p className="mt-2 text-2xl font-semibold text-amber-950">
            {formatINR(paymentStats.totalOutstanding)}
          </p>
        </Card>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Place your first order from the product catalog."
          icon={ClipboardList}
          action={
            <Link
              href="/distributor/catalog"
              className="inline-flex rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Browse catalog
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const closed = ["rejected", "cancelled"].includes(order.status);
            const balance = orderBalanceDue(order);
            return (
              <Link key={order.id} href={`/distributor/orders/${order.id}`}>
                <Card className="list-row mb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{order.order_number}</h3>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(order.created_at)}
                      </p>
                      <p className="mt-2 text-sm text-slate-600">
                        {order.order_items
                          ?.map((i) => `${i.product_name} ×${i.quantity}`)
                          .join(", ")}
                      </p>
                    </div>
                    <div className="space-y-2 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <StatusBadge status={order.status} />
                        {!closed ? (
                          <PaymentStatusBadge status={order.payment_status} />
                        ) : null}
                      </div>
                      <p className="font-medium">
                        {formatINR(order.total_amount)}
                      </p>
                      {!closed ? (
                        <p className="text-xs text-amber-800">
                          Due {formatINR(balance)} · Paid{" "}
                          {formatINR(order.amount_paid)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
