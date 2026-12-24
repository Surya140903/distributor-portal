import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ConfirmPaymentForm } from "@/components/admin/confirm-payment-form";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrderActions } from "@/components/admin/order-actions";
import { PaymentSummaryCard } from "@/components/shared/payment-summary-card";
import { PageHero } from "@/components/shared/page-hero";
import { getOrder } from "@/lib/db/queries";
import { canConfirmPayments, isScopedHead } from "@/lib/roles";
import { orderBalanceDue, ORDER_STATUS_LABELS } from "@/lib/types";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAdmin();
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();

  if (
    isScopedHead(user) &&
    order.users?.head_id &&
    order.users.head_id !== user.id
  ) {
    notFound();
  }

  const timeline = [
    { label: "Placed", at: order.created_at },
    { label: "Accepted", at: order.accepted_at },
    { label: "Dispatched", at: order.dispatched_at },
    { label: "Delivered", at: order.delivered_at },
    { label: "Rejected", at: order.rejected_at },
    { label: "Cancelled", at: order.cancelled_at },
  ].filter((t) => t.at);

  const balance = orderBalanceDue(order);
  const showConfirm =
    canConfirmPayments(user) &&
    balance > 0 &&
    !["rejected", "cancelled"].includes(order.status);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/admin/orders"
        className="text-sm font-medium text-teal-700 hover:text-teal-900"
      >
        ← Back to orders
      </Link>

      <PageHero
        title={order.order_number}
        subtitle={`Placed ${formatDateTime(order.created_at)} · ${ORDER_STATUS_LABELS[order.status]}`}
        action={<StatusBadge status={order.status} />}
      />

      <Card className="space-y-2">
        <h2 className="font-semibold">Dealer</h2>
        <p className="text-lg font-medium text-slate-900">
          {order.users?.full_name}
        </p>
        <p className="text-sm text-slate-600">{order.users?.phone_number}</p>
        <p className="text-sm text-slate-600">
          Login: {order.users?.login_name}
          {order.users?.company_name
            ? ` · ${order.users.company_name}`
            : ""}
        </p>
      </Card>

      <PaymentSummaryCard order={order} payments={order.payments} />

      {showConfirm ? (
        <Card>
          <h2 className="mb-3 font-semibold">Confirm payment received</h2>
          <ConfirmPaymentForm
            orderId={order.id}
            orderNumber={order.order_number}
            balanceDue={balance}
          />
        </Card>
      ) : null}

      <Card>
        <h2 className="mb-3 font-semibold">Items</h2>
        <ul className="space-y-2">
          {order.order_items?.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between border-b border-slate-100 py-2.5 text-sm last:border-0"
            >
              <div>
                <p className="font-medium">{item.product_name}</p>
                <p className="text-slate-500">
                  {item.product_sku} · {formatINR(item.unit_price)} ×{" "}
                  {item.quantity}
                </p>
              </div>
              <p className="font-medium">{formatINR(item.line_total)}</p>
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

      {timeline.length > 0 ? (
        <Card>
          <h2 className="mb-3 font-semibold">Timeline</h2>
          <ul className="space-y-2">
            {timeline.map((event) => (
              <li
                key={`${event.label}-${event.at}`}
                className="flex items-center justify-between text-sm"
              >
                <span className="font-medium text-slate-800">{event.label}</span>
                <span className="text-slate-500">
                  {formatDateTime(event.at!)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card>
        <h2 className="mb-3 font-semibold">Actions</h2>
        <OrderActions
          orderId={order.id}
          status={order.status}
          orderNumber={order.order_number}
          distributorPhone={order.users?.phone_number}
        />
      </Card>
    </div>
  );
}
