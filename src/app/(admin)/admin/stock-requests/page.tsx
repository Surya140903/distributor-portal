import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { CloseStockRequestButton } from "@/components/admin/close-stock-request";
import { listStockRequests } from "@/lib/db/queries";
import { formatDateTime } from "@/lib/utils";

export default async function AdminStockRequestsPage() {
  await requireUser("HEAD");
  const requests = await listStockRequests();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Stock requests</h1>
        <p className="mt-1 text-sm text-slate-600">
          Requests do not deduct inventory. Restock the product to notify the
          distributor automatically.
        </p>
      </div>

      {requests.length === 0 ? (
        <EmptyState title="No stock requests" />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <Card key={req.id} className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">
                    {req.products?.name} ({req.products?.sku})
                  </h3>
                  <p className="text-sm text-slate-600">
                    {req.users?.full_name} · {req.users?.phone_number}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(req.created_at)}
                  </p>
                </div>
                <Badge
                  className={
                    req.status === "open"
                      ? "bg-amber-100 text-amber-800"
                      : req.status === "fulfilled"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                  }
                >
                  {req.status}
                </Badge>
              </div>
              <p className="text-sm">
                Requested <strong>{req.requested_qty}</strong> · Available at
                request: {req.available_qty_at_request} · Current stock:{" "}
                {req.products?.stock_qty ?? "—"}
              </p>
              {req.message ? (
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {req.message}
                </p>
              ) : null}
              {req.status === "open" ? (
                <CloseStockRequestButton id={req.id} />
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
