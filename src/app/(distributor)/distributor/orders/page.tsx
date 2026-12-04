import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { listOrders } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function DistributorOrdersPage() {
  const user = await requireUser("DISTRIBUTOR");
  const orders = listOrders({ distributorId: user.id });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">My orders</h1>
        <p className="mt-1 text-sm text-slate-600">
          Track status from pending through delivery.
        </p>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Place your first order from the product catalog."
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link key={order.id} href={`/distributor/orders/${order.id}`}>
              <Card className="mb-3 transition hover:border-teal-300">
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
                  <div className="text-right">
                    <StatusBadge status={order.status} />
                    <p className="mt-2 font-medium">
                      {formatINR(order.total_amount)}
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
