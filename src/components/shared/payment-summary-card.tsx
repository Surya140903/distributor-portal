import { Card } from "@/components/ui/card";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import {
  orderBalanceDue,
  type Order,
  type Payment,
} from "@/lib/types";
import { formatDateTime, formatINR } from "@/lib/utils";

export function PaymentSummaryCard({
  order,
  payments,
  compact = false,
}: {
  order: Pick<
    Order,
    "total_amount" | "amount_paid" | "payment_status" | "status"
  >;
  payments?: Payment[];
  compact?: boolean;
}) {
  const isClosed =
    order.status === "rejected" || order.status === "cancelled";
  const balance = orderBalanceDue(order);

  return (
    <Card className={compact ? "p-4" : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">Payment</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {isClosed
              ? "Order closed — payment tracking paused"
              : "Outstanding balance updates when payment is confirmed"}
          </p>
        </div>
        <PaymentStatusBadge status={order.payment_status} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-slate-50/80 px-3.5 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Order amount
          </p>
          <p className="mt-1 text-lg font-semibold text-slate-900">
            {formatINR(order.total_amount)}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-emerald-700/80">
            Amount paid
          </p>
          <p className="mt-1 text-lg font-semibold text-emerald-900">
            {formatINR(order.amount_paid)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/70 px-3.5 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-amber-800/80">
            Balance due
          </p>
          <p className="mt-1 text-lg font-semibold text-amber-950">
            {formatINR(balance)}
          </p>
        </div>
      </div>

      {payments && payments.length > 0 ? (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-slate-800">
            Payment history
          </h3>
          <ul className="mt-2 space-y-2">
            {payments.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {formatINR(payment.amount)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Confirmed {formatDateTime(payment.confirmed_at)}
                    {payment.confirmed_by_name
                      ? ` · ${payment.confirmed_by_name}`
                      : ""}
                  </p>
                  {payment.note ? (
                    <p className="mt-1 text-xs text-slate-600">{payment.note}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
