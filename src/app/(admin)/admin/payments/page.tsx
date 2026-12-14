import Link from "next/link";
import { Wallet } from "lucide-react";
import { requireAboveHead } from "@/lib/auth";
import { ConfirmPaymentForm } from "@/components/admin/confirm-payment-form";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
import { Card } from "@/components/ui/card";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  getReceivablesSummary,
  listPayableOrders,
  listPaymentHistory,
} from "@/lib/db/payments";
import { listDistributors, listHeads } from "@/lib/db/queries";
import {
  orderBalanceDue,
  type PaymentStatus,
} from "@/lib/types";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    dealer?: string;
    head?: string;
    status?: string;
    q?: string;
  }>;
}) {
  await requireAboveHead();
  const params = await searchParams;

  const paymentStatus =
    params.status === "pending" ||
    params.status === "partial" ||
    params.status === "paid" ||
    params.status === "outstanding"
      ? (params.status as PaymentStatus | "outstanding")
      : "outstanding";

  const [summary, dealers, heads, rows, history] = await Promise.all([
    getReceivablesSummary(),
    listDistributors(),
    listHeads(),
    listPayableOrders({
      paymentStatus,
      distributorId: params.dealer || undefined,
      headId: params.head || undefined,
      q: params.q || undefined,
    }),
    listPaymentHistory({ limit: 20 }),
  ]);

  return (
    <div className="space-y-8">
      <PageHero
        title="Payment management"
        subtitle="Confirm payments received from dealers. Balances update instantly after confirmation."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Order value",
            value: formatINR(summary.totalOrderValue),
            tone: "",
          },
          {
            label: "Received",
            value: formatINR(summary.totalReceived),
            tone: "stat-tile-ink",
          },
          {
            label: "Outstanding",
            value: formatINR(summary.totalOutstanding),
            tone: "stat-tile-amber",
          },
          {
            label: "Open dues",
            value: `${summary.pendingCount + summary.partialCount}`,
            tone: "",
          },
        ].map((stat, i) => (
          <Card
            key={stat.label}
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
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-2 text-2xl font-semibold text-teal-950">
              {stat.value}
            </p>
          </Card>
        ))}
      </div>

      <Card>
        <form className="grid gap-3 md:grid-cols-5">
          <Input
            name="q"
            defaultValue={params.q || ""}
            placeholder="Order # or dealer"
          />
          <Select name="dealer" defaultValue={params.dealer || ""}>
            <option value="">All dealers</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name}
              </option>
            ))}
          </Select>
          <Select name="head" defaultValue={params.head || ""}>
            <option value="">All heads</option>
            {heads.map((h) => (
              <option key={h.id} value={h.id}>
                {h.full_name}
              </option>
            ))}
          </Select>
          <Select name="status" defaultValue={paymentStatus}>
            <option value="outstanding">Pending + partial</option>
            <option value="pending">Pending</option>
            <option value="partial">Partially paid</option>
            <option value="paid">Received</option>
          </Select>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
        </form>
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          title="No matching payments"
          description="Try a different dealer, head, or payment status filter."
          icon={Wallet}
        />
      ) : (
        <div className="space-y-4">
          {rows.map((row) => {
            const balance = orderBalanceDue({
              total_amount: Number(row.total_amount),
              amount_paid: Number(row.amount_paid ?? 0),
            });
            const paymentStatusValue = String(
              row.payment_status
            ) as PaymentStatus;
            return (
              <Card key={String(row.id)} className="animate-rise">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/orders/${row.id}`}
                        className="text-lg font-semibold text-teal-900 hover:underline"
                      >
                        {String(row.order_number)}
                      </Link>
                      <PaymentStatusBadge status={paymentStatusValue} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      {String(row.dealer_name)}
                      {row.dealer_company
                        ? ` · ${String(row.dealer_company)}`
                        : ""}
                      {row.head_name ? ` · Head: ${String(row.head_name)}` : ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      Placed {formatDateTime(String(row.created_at))}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-slate-500">Order · Paid · Due</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {formatINR(Number(row.total_amount))} ·{" "}
                      {formatINR(Number(row.amount_paid ?? 0))} ·{" "}
                      <span className="text-amber-800">
                        {formatINR(balance)}
                      </span>
                    </p>
                  </div>
                </div>

                {balance > 0 ? (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <ConfirmPaymentForm
                      orderId={String(row.id)}
                      orderNumber={String(row.order_number)}
                      balanceDue={balance}
                    />
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <h2 className="font-semibold text-slate-900">
          Recent confirmation history
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Latest payments confirmed by Above Head Admin
        </p>
        {history.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No payments confirmed yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {history.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 px-3.5 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {payment.order_number} · {payment.distributor_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(payment.confirmed_at)}
                    {payment.confirmed_by_name
                      ? ` · by ${payment.confirmed_by_name}`
                      : ""}
                  </p>
                </div>
                <p className="font-semibold text-emerald-800">
                  {formatINR(payment.amount)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
