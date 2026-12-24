import { requireUser } from "@/lib/auth";
import { CatalogClient } from "@/components/distributor/catalog-client";
import { PageHero } from "@/components/shared/page-hero";
import { listCategories, listProducts } from "@/lib/db/queries";

export default async function CatalogPage() {
  await requireUser("DISTRIBUTOR");
  const [products, categories] = await Promise.all([
    listProducts({ activeOnly: true }),
    listCategories(),
  ]);
  return (
    <div className="space-y-6">
      <PageHero
        title="Product catalog"
        subtitle="Browse live stock, add what you need, or request more when shelves run thin."
      />
      <CatalogClient products={products} categories={categories} />
    </div>
  );
}
