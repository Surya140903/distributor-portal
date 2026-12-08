import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
import { listOrders } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function DistributorOrdersPage() {
  const user = await requireUser("DISTRIBUTOR");
  const orders = await listOrders({ distributorId: user.id });

  return (
    <div className="space-y-6">
      <PageHero
        title="My orders"
        subtitle="Track every order from pending through delivery."
        action={
          <Link
            href="/distributor/catalog"
            className="inline-flex items-center rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
          >
            New order
          </Link>
        }
      />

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
          {orders.map((order) => (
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
