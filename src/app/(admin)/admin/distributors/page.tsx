import Link from "next/link";
import { requireUser } from "@/lib/auth";
import {
  CreateDistributorForm,
  DistributorRow,
} from "@/components/admin/distributor-forms";
import { EmptyState } from "@/components/shared/empty-state";
import {
  distributorOrderTotals,
  listDistributors,
} from "@/lib/db/queries";
import { formatINR } from "@/lib/utils";

export default async function DistributorsPage() {
  await requireUser("HEAD");
  const distributors = await listDistributors();
  const totals = await distributorOrderTotals(distributors.map((d) => d.id));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Distributors</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create accounts, manage profiles, and review order totals. Role is
          always DISTRIBUTOR — Head accounts cannot be created here.
        </p>
      </div>

      <CreateDistributorForm />

      <div className="space-y-4">
        {distributors.length === 0 ? (
          <EmptyState
            title="No distributors yet"
            description="Create the first distributor account above."
          />
        ) : (
          distributors.map((d) => (
            <div key={d.id} className="space-y-2">
              <DistributorRow distributor={d} />
              <div className="flex items-center justify-between px-2 text-sm text-slate-600">
                <span>
                  Lifetime order value:{" "}
                  <strong>{formatINR(totals[d.id] || 0)}</strong>
                </span>
                <Link
                  href={`/admin/orders?distributor=${d.id}`}
                  className="text-teal-700"
                >
                  View orders
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
