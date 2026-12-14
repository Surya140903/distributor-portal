import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { CancelOrderButton } from "@/components/distributor/cancel-order-button";
import { PaymentSummaryCard } from "@/components/shared/payment-summary-card";
import { PageHero } from "@/components/shared/page-hero";
import { getOrder } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";
import { ORDER_STATUS_LABELS } from "@/lib/types";

const STEPS = ["pending", "accepted", "dispatched", "delivered"] as const;

export default async function DistributorOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser("DISTRIBUTOR");
  const { id } = await params;
  const order = await getOrder(id, user.id);
  if (!order) notFound();

  const activeIdx = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  const isTerminal = ["rejected", "cancelled"].includes(order.status);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/distributor/orders"
        className="text-sm font-medium text-teal-700 hover:text-teal-900"
      >
        ← Back to orders
      </Link>

      <PageHero
        title={order.order_number}
        subtitle={`Placed ${formatDateTime(order.created_at)}`}
        action={<StatusBadge status={order.status} />}
      />

      {!isTerminal ? (
        <PaymentSummaryCard order={order} payments={order.payments} />
      ) : (
        <Card className="border-slate-200 bg-slate-50">
          <h2 className="font-semibold text-slate-900">Order closed</h2>
          <p className="mt-1 text-sm text-slate-600">
            This order was {ORDER_STATUS_LABELS[order.status].toLowerCase()}
            {order.cancelled_at || order.rejected_at
              ? ` on ${formatDateTime(
                  (order.cancelled_at || order.rejected_at)!
                )}`
              : ""}
            . Reserved stock was restored where applicable.
          </p>
        </Card>
      )}

      {isTerminal ? null : (
        <Card>
          <h2 className="mb-4 font-semibold">Tracking</h2>
          <ol className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {STEPS.map((step, idx) => {
              const done = activeIdx >= idx;
              const current = activeIdx === idx;
              return (
                <li
                  key={step}
                  className={`rounded-2xl px-3 py-3.5 text-center text-sm font-medium transition ${
                    done
                      ? current
                        ? "bg-gradient-to-b from-teal-500 to-teal-700 text-white shadow-md shadow-teal-900/20"
                        : "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {ORDER_STATUS_LABELS[step]}
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-semibold">Items</h2>
        <ul className="space-y-2">
          {order.order_items?.map((item) => (
            <li
              key={item.id}
              className="flex justify-between border-b border-slate-100 py-2.5 text-sm last:border-0"
            >
              <span>
                {item.product_name} × {item.quantity}
              </span>
              <span className="font-medium">{formatINR(item.line_total)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-right text-lg font-semibold">
          Total {formatINR(order.total_amount)}
        </p>
        {order.notes ? (
          <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Note: {order.notes}
          </p>
        ) : null}
      </Card>

      {order.status === "pending" ? (
        <Card>
          <CancelOrderButton orderId={order.id} />
          <p className="mt-2 text-xs text-slate-500">
            Cancelling a pending order restores reserved stock.
          </p>
        </Card>
      ) : null}
    </div>
  );
}
