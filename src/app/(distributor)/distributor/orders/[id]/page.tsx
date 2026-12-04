import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { CancelOrderButton } from "@/components/distributor/cancel-order-button";
import { getOrder } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";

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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/distributor/orders" className="text-sm text-teal-700">
        ← Back to orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{order.order_number}</h1>
          <p className="text-sm text-slate-600">
            Placed {formatDateTime(order.created_at)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {!["rejected", "cancelled"].includes(order.status) ? (
        <Card>
          <h2 className="mb-4 font-semibold">Tracking</h2>
          <ol className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {STEPS.map((step, idx) => {
              const done = activeIdx >= idx;
              return (
                <li
                  key={step}
                  className={`rounded-xl px-3 py-3 text-center text-sm ${
                    done
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {step}
                </li>
              );
            })}
          </ol>
        </Card>
      ) : null}

      <Card>
        <h2 className="mb-3 font-semibold">Items</h2>
        <ul className="space-y-2">
          {order.order_items?.map((item) => (
            <li
              key={item.id}
              className="flex justify-between border-b border-slate-100 py-2 text-sm"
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
