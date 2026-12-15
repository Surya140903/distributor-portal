import Link from "next/link";
import { IndianRupee } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
import { SectionHeader } from "@/components/shared/section-header";
import { Card } from "@/components/ui/card";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import {
  getDealerReceivables,
  getHeadReceivables,
  getReceivablesSummary,
  listPayableOrders,
  listPaymentHistory,
} from "@/lib/db/payments";
import { orderBalanceDue, type PaymentStatus } from "@/lib/types";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function AdminReceivablesPage() {
  const user = await requireAdmin();
  const scope =
    user.role === "HEAD" ? { headId: user.id } : undefined;
  const isAboveHead =
    user.role === "ABOVE_HEAD" || Boolean(user.is_above_head);

  const [summary, dealers, outstanding, history, headRows] = await Promise.all([
    getReceivablesSummary(scope),
    getDealerReceivables(scope),
    listPayableOrders({
      paymentStatus: "outstanding",
      headId: scope?.headId,
    }),
    listPaymentHistory({
      headId: scope?.headId,
      limit: 25,
    }),
    isAboveHead ? getHeadReceivables() : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-8">
      <PageHero
        title="Receivables"
        subtitle={
          isAboveHead
            ? "System-wide order value, collections, and outstanding dealer balances."
            : "Track collections and outstanding balances for dealers under your distributor account."
        }
        action={
          isAboveHead ? (
            <Link
              href="/admin/payments"
              className="inline-flex items-center rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
            >
              Confirm payments
            </Link>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Orders tracked",
            value: String(summary.orderCount),
          },
          {
            label: "Total order value",
            value: formatINR(summary.totalOrderValue),
          },
          {
            label: "Amount received",
            value: formatINR(summary.totalReceived),
          },
          {
            label: "Outstanding",
            value: formatINR(summary.totalOutstanding),
          },
        ].map((stat, i) => (
          <Card
            key={stat.label}
            className={`stat-tile ${
              i === 3 ? "stat-tile-amber" : i === 2 ? "stat-tile-ink" : ""
            } ${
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

      {isAboveHead && headRows.length > 0 ? (
        <Card className="animate-rise">
          <SectionHeader
            title="Distributor-wise receivables"
            description="Collections rolled up by distributor hierarchy"
          />
          <div className="space-y-2.5">
            {headRows.map((row) => (
              <div
                key={row.headId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 px-3.5 py-3"
              >
                <div>
                  <p className="font-medium text-slate-900">{row.headName}</p>
                  <p className="text-xs text-slate-500">
                    {row.dealerCount} dealers · {row.orderCount} orders
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="text-slate-500">
                    Value {formatINR(row.totalOrderValue)}
                  </p>
                  <p className="font-semibold text-emerald-800">
                    Received {formatINR(row.totalReceived)}
                  </p>
                  <p className="font-semibold text-amber-800">
                    Due {formatINR(row.totalOutstanding)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="animate-rise">
          <SectionHeader
            title="Dealer-wise receivables"
            description="Pending collections by dealer"
          />
          {dealers.length === 0 ? (
            <EmptyState
              title="No dealer orders yet"
              description="Receivables appear after dealers place orders."
              icon={IndianRupee}
            />
          ) : (
            <div className="space-y-2.5">
              {dealers.map((dealer) => (
                <Link
                  key={dealer.distributorId}
                  href={`/admin/orders?distributor=${dealer.distributorId}`}
                  className="list-row flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 px-3.5 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {dealer.distributorName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {dealer.companyName || dealer.loginName}
                      {dealer.headName && isAboveHead
                        ? ` · ${dealer.headName}`
                        : ""}{" "}
                      · {dealer.orderCount} orders
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-slate-500">
                      {formatINR(dealer.totalOrderValue)}
                    </p>
                    <p className="font-semibold text-amber-800">
                      Due {formatINR(dealer.totalOutstanding)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="animate-rise-delay-1">
          <SectionHeader
            title="Pending & partially paid"
            description={`${summary.pendingCount} pending · ${summary.partialCount} partial`}
          />
          {outstanding.length === 0 ? (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-8 text-center">
              <p className="font-medium text-emerald-900">All clear</p>
              <p className="mt-1 text-sm text-emerald-700/80">
                No outstanding dealer balances in this view.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {outstanding.slice(0, 12).map((row) => {
                const balance = orderBalanceDue({
                  total_amount: Number(row.total_amount),
                  amount_paid: Number(row.amount_paid ?? 0),
                });
                return (
                  <Link
                    key={String(row.id)}
                    href={`/admin/orders/${row.id}`}
                    className="list-row flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50/50 to-white px-3.5 py-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-slate-900">
                          {String(row.order_number)}
                        </p>
                        <PaymentStatusBadge
                          status={String(row.payment_status) as PaymentStatus}
                        />
                      </div>
                      <p className="text-xs text-slate-500">
                        {String(row.dealer_name)}
                      </p>
                    </div>
                    <p className="font-semibold text-amber-900">
                      {formatINR(balance)}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Card className="animate-rise">
        <SectionHeader
          title="Payment confirmation history"
          description="Read-only log of confirmed receipts"
        />
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No payments confirmed yet.</p>
        ) : (
          <ul className="space-y-2">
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
                      ? ` · ${payment.confirmed_by_name}`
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
