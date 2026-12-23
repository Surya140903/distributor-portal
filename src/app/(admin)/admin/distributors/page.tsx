import Link from "next/link";
import { Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  CreateDistributorForm,
  DistributorRow,
} from "@/components/admin/distributor-forms";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHero } from "@/components/shared/page-hero";
import { Card } from "@/components/ui/card";
import {
  distributorOrderTotals,
  distributorsWithoutHistory,
  listDistributors,
} from "@/lib/db/queries";
import { formatINR } from "@/lib/utils";

export default async function DistributorsPage() {
  const user = await requireAdmin();
  const distributors = await listDistributors(
    user.role === "HEAD" ? { headId: user.id } : undefined
  );
  const ids = distributors.map((d) => d.id);
  const [totals, deletableIds] = await Promise.all([
    distributorOrderTotals(ids),
    distributorsWithoutHistory(ids),
  ]);
  const activeCount = distributors.filter((d) => d.is_active).length;

  return (
    <div className="space-y-8">
      <PageHero
        title="Dealers"
        subtitle="Create dealer accounts, manage profiles, and review order totals. Head office distributes; dealers place orders here."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="stat-tile animate-rise">
          <p className="text-sm text-slate-500">Total dealers</p>
          <p className="mt-2 text-3xl font-semibold text-teal-950">
            {distributors.length}
          </p>
        </Card>
        <Card className="stat-tile stat-tile-ink animate-rise-delay-1">
          <p className="text-sm text-slate-500">Active accounts</p>
          <p className="mt-2 text-3xl font-semibold text-teal-950">
            {activeCount}
          </p>
        </Card>
      </div>

      <CreateDistributorForm />

      <div className="space-y-4">
        {distributors.length === 0 ? (
          <EmptyState
            title="No dealers yet"
            description="Create the first dealer account with Add dealer."
            icon={Users}
          />
        ) : (
          distributors.map((d) => (
            <div key={d.id} className="space-y-2">
              <DistributorRow
                distributor={d}
                canDelete={deletableIds.has(d.id)}
              />
              <div className="flex items-center justify-between px-2 text-sm text-slate-600">
                <span>
                  Lifetime order value:{" "}
                  <strong className="text-slate-900">
                    {formatINR(totals[d.id] || 0)}
                  </strong>
                </span>
                <Link
                  href={`/admin/orders?distributor=${d.id}`}
                  className="font-medium text-teal-700 hover:text-teal-900"
                >
                  View orders →
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
