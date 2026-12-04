import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrderActions } from "@/components/admin/order-actions";
import { getOrder } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser("HEAD");
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/admin/orders" className="text-sm text-teal-700">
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

      <Card className="space-y-2">
        <h2 className="font-semibold">Distributor</h2>
        <p>{order.users?.full_name}</p>
        <p className="text-sm text-slate-600">{order.users?.phone_number}</p>
        <p className="text-sm text-slate-600">
          Login: {order.users?.login_name}
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Items</h2>
        <ul className="space-y-2">
          {order.order_items?.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between border-b border-slate-100 py-2 text-sm"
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
      </Card>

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
