"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ProductImage } from "@/components/shared/product-image";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useCart } from "@/components/distributor/cart-context";
import { StockRequestForm } from "@/components/distributor/stock-request-form";
import { cn, formatINR } from "@/lib/utils";
import type { Category, Product } from "@/lib/types";

export function CatalogClient({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const { addItem } = useCart();
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [requestFor, setRequestFor] = useState<Product | null>(null);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchesCategory = !categoryId || p.category_id === categoryId;
      const hay = `${p.name} ${p.sku} ${p.description || ""}`.toLowerCase();
      const matchesQ = !q || hay.includes(q.toLowerCase());
      return matchesCategory && matchesQ;
    });
  }, [products, q, categoryId]);

  return (
    <div className="space-y-6">
      <div className="glass-panel animate-rise grid gap-3 rounded-[1.5rem] p-3 md:grid-cols-[1fr_220px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products, SKU..."
            className="rounded-xl border-slate-200/80 bg-white/90 py-2.5 pl-10"
          />
        </div>
        <Select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="border-slate-200/80 bg-white/90"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {message ? (
        <p className="animate-pop rounded-2xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {message}
        </p>
      ) : null}

      {requestFor ? (
        <Card className="animate-pop border-teal-200 bg-gradient-to-br from-white to-teal-50/50">
          <h3 className="mb-2 text-lg font-semibold">
            Request stock: {requestFor.name}
          </h3>
          <p className="mb-3 text-sm text-slate-600">
            Available now: {requestFor.stock_qty}. This does not place an order
            or reserve inventory.
          </p>
          <StockRequestForm
            productId={requestFor.id}
            onDone={() => {
              setRequestFor(null);
              setMessage("Stock request submitted to Head/Admin.");
            }}
          />
          <Button
            type="button"
            variant="ghost"
            className="mt-2"
            onClick={() => setRequestFor(null)}
          >
            Cancel
          </Button>
        </Card>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((product, index) => {
          const low = product.stock_qty <= product.low_stock_threshold;
          return (
            <Card
              key={product.id}
              className={cn(
                "product-card flex flex-col gap-0 overflow-hidden p-0",
                index % 3 === 1 && "animate-rise-delay-1",
                index % 3 === 2 && "animate-rise-delay-2",
                index % 3 === 0 && "animate-rise"
              )}
            >
              <ProductImage
                path={product.image_path}
                alt={product.name}
                className="h-48 w-full rounded-none rounded-t-[1.35rem]"
              />
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  <h3 className="text-xl font-semibold text-slate-900">
                    {product.name}
                  </h3>
                  <p className="text-xs tracking-wide text-slate-500">
                    {product.sku}
                  </p>
                </div>
                <p className="line-clamp-2 flex-1 text-sm text-slate-600">
                  {product.description || "No description"}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-2xl font-semibold text-teal-800">
                    {formatINR(product.price)}
                  </span>
                  <Badge
                    className={
                      product.stock_qty === 0
                        ? "bg-red-100 text-red-700"
                        : low
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                    }
                  >
                    {product.stock_qty} in stock
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    disabled={product.stock_qty <= 0}
                    onClick={() => {
                      const result = addItem({
                        productId: product.id,
                        name: product.name,
                        sku: product.sku,
                        price: Number(product.price),
                        stockQty: product.stock_qty,
                        imagePath: product.image_path,
                      });
                      setMessage(
                        result.ok
                          ? `Added ${product.name} to cart.`
                          : result.error || "Could not add."
                      );
                    }}
                  >
                    Add to cart
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setRequestFor(product)}
                  >
                    Request stock
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <Card className="border-dashed bg-white/60 py-12 text-center">
          <p className="text-lg font-semibold text-slate-800">No matches</p>
          <p className="mt-1 text-sm text-slate-500">
            Try another search or category.
          </p>
        </Card>
      ) : null}
    </div>
  );
}
