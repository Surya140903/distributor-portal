import { requireUser } from "@/lib/auth";
import { CatalogClient } from "@/components/distributor/catalog-client";
import { PageHero } from "@/components/shared/page-hero";
import { listCategories, listProducts } from "@/lib/db/queries";

export default async function CatalogPage() {
  await requireUser("DISTRIBUTOR");
  return (
    <div className="space-y-6">
      <PageHero
        title="Product catalog"
        subtitle="Browse live stock, add what you need, or request more when shelves run thin."
      />
      <CatalogClient
        products={await listProducts({ activeOnly: true })}
        categories={await listCategories()}
      />
    </div>
  );
}
