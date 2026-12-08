import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
import { CloseStockRequestButton } from "@/components/admin/close-stock-request";
import { listStockRequests } from "@/lib/db/queries";
import { formatDateTime } from "@/lib/utils";

const STATUS_STYLES = {
  open: "bg-amber-100 text-amber-800",
  fulfilled: "bg-emerald-100 text-emerald-800",
  closed: "bg-slate-100 text-slate-600",
} as const;

const STATUS_LABELS = {
  open: "Open",
  fulfilled: "Fulfilled",
  closed: "Closed",
} as const;

export default async function AdminStockRequestsPage() {
  await requireUser("HEAD");
  const requests = await listStockRequests();
  const openCount = requests.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-6">
      <PageHero
        title="Stock requests"
        subtitle="Requests do not deduct inventory. Restock the product to notify the distributor automatically."
        action={
          openCount > 0 ? (
            <span className="rounded-xl bg-amber-300 px-3 py-1.5 text-sm font-bold text-slate-900">
              {openCount} open
            </span>
          ) : null
        }
      />

      {requests.length === 0 ? (
        <EmptyState
          title="No stock requests"
          description="When dealers ask for more stock, requests appear here."
          icon={PackageSearch}
        />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <Card
              key={req.id}
              className={`space-y-3 ${
                req.status === "open"
                  ? "border-amber-200 bg-gradient-to-br from-amber-50/50 to-white"
                  : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {req.products?.name}{" "}
                    <span className="text-slate-500">
                      ({req.products?.sku})
                    </span>
                  </h3>
                  <p className="text-sm text-slate-600">
                    {req.users?.full_name} · {req.users?.phone_number}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(req.created_at)}
                  </p>
                </div>
                <Badge className={STATUS_STYLES[req.status]}>
                  {STATUS_LABELS[req.status]}
                </Badge>
              </div>
              <p className="text-sm text-slate-700">
                Requested <strong>{req.requested_qty}</strong> · Available at
                request: {req.available_qty_at_request} · Current stock:{" "}
                <strong>{req.products?.stock_qty ?? "—"}</strong>
              </p>
              {req.message ? (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {req.message}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {req.status === "open" ? (
                  <>
                    <Link
                      href={`/admin/inventory?highlight=${req.product_id}`}
                      className="inline-flex items-center rounded-xl bg-gradient-to-b from-teal-500 to-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-900/15"
                    >
                      Restock product
                    </Link>
                    <CloseStockRequestButton id={req.id} />
                  </>
                ) : (
                  <Link
                    href={`/admin/inventory?highlight=${req.product_id}`}
                    className="text-sm font-medium text-teal-700 hover:text-teal-900"
                  >
                    View product →
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
