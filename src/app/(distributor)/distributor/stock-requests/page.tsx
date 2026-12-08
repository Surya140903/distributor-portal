import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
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

export default async function DistributorStockRequestsPage() {
  const user = await requireUser("DISTRIBUTOR");
  const requests = await listStockRequests({ distributorId: user.id });

  return (
    <div className="space-y-6">
      <PageHero
        title="My stock requests"
        subtitle="Submitted when you need more than available stock. No inventory is deducted."
        action={
          <Link
            href="/distributor/catalog"
            className="inline-flex items-center rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
          >
            Request from catalog
          </Link>
        }
      />

      {requests.length === 0 ? (
        <EmptyState
          title="No stock requests yet"
          description="When a product runs short, open it in the catalog and send a stock request."
          icon={PackageSearch}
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
          {requests.map((req) => (
            <Card
              key={req.id}
              className={
                req.status === "open"
                  ? "border-amber-200 bg-gradient-to-br from-amber-50/40 to-white"
                  : ""
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {req.products?.name}{" "}
                    <span className="text-slate-500">
                      ({req.products?.sku})
                    </span>
                  </h3>
                  <p className="text-sm text-slate-600">
                    Requested {req.requested_qty} · Available then{" "}
                    {req.available_qty_at_request}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(req.created_at)}
                  </p>
                  {req.message ? (
                    <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
                      {req.message}
                    </p>
                  ) : null}
                </div>
                <Badge className={STATUS_STYLES[req.status]}>
                  {STATUS_LABELS[req.status]}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
