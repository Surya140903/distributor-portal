import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProductImage } from "@/components/shared/product-image";
import { PageHero } from "@/components/shared/page-hero";
import { RestockForm } from "@/components/admin/restock-form";
import { CategoryForm } from "@/components/admin/category-form";
import { InventoryClient } from "@/components/admin/inventory-client";
import { listCategories, listProducts } from "@/lib/db/queries";
import { formatINR } from "@/lib/utils";

export default async function InventoryPage() {
  await requireUser("HEAD");
  const products = await listProducts();
  const categories = await listCategories();

  return (
    <div className="space-y-8">
      <PageHero
        title="Inventory"
        subtitle="Add products, upload images, and restock. Every stock change is logged."
      />

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Categories</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {categories.map((c) => (
            <Badge key={c.id} className="bg-slate-100 text-slate-700">
              {c.name}
            </Badge>
          ))}
        </div>
        <CategoryForm />
      </Card>

      <InventoryClient products={products} categories={categories} />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {products.map((product) => {
          const low = product.stock_qty <= product.low_stock_threshold;
          return (
            <Card key={product.id} className="product-card space-y-3 overflow-hidden p-3">
              <ProductImage
                path={product.image_path}
                alt={product.name}
                className="h-44 w-full"
              />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{product.name}</h3>
                  <p className="text-xs text-slate-500">{product.sku}</p>
                </div>
                <Badge
                  className={
                    product.is_active
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                  }
                >
                  {product.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <p className="line-clamp-2 text-sm text-slate-600">
                {product.description || "No description"}
              </p>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{formatINR(product.price)}</span>
                <span
                  className={
                    low ? "font-semibold text-amber-700" : "text-slate-600"
                  }
                >
                  Stock: {product.stock_qty}
                </span>
              </div>
              <RestockForm productId={product.id} />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
