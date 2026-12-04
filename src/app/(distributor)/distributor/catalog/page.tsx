import { requireUser } from "@/lib/auth";
import { CatalogClient } from "@/components/distributor/catalog-client";
import { listCategories, listProducts } from "@/lib/db/queries";

export default async function CatalogPage() {
  await requireUser("DISTRIBUTOR");
  return (
    <div className="space-y-6">
      <div className="animate-rise">
        <h1 className="text-3xl font-semibold text-slate-900 md:text-4xl">
          Products
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse available stock, add to cart, or request more when needed.
        </p>
      </div>
      <CatalogClient
        products={listProducts({ activeOnly: true })}
        categories={listCategories()}
      />
    </div>
  );
}
