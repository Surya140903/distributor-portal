import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { listStockRequests } from "@/lib/db/queries";
import { formatDateTime } from "@/lib/utils";

export default async function DistributorStockRequestsPage() {
  const user = await requireUser("DISTRIBUTOR");
  const requests = await listStockRequests({ distributorId: user.id });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">My stock requests</h1>
        <p className="mt-1 text-sm text-slate-600">
          Submitted when you need more than available stock. No inventory is
          deducted.
        </p>
      </div>

      {requests.length === 0 ? (
        <EmptyState title="No stock requests yet" />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <Card key={req.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">
                    {req.products?.name} ({req.products?.sku})
                  </h3>
                  <p className="text-sm text-slate-600">
                    Requested {req.requested_qty} · Available then{" "}
                    {req.available_qty_at_request}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(req.created_at)}
                  </p>
                  {req.message ? (
                    <p className="mt-2 text-sm text-slate-700">{req.message}</p>
                  ) : null}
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
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
