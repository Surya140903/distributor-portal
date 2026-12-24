"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { PackageSearch, Search, ShoppingCart, X } from "lucide-react";
import { ProductImage } from "@/components/shared/product-image";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
  const deferredQ = useDeferredValue(q);
  const [categoryId, setCategoryId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [requestFor, setRequestFor] = useState<Product | null>(null);

  const filtered = useMemo(() => {
    const needle = deferredQ.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCategory = !categoryId || p.category_id === categoryId;
      if (!matchesCategory) return false;
      if (!needle) return true;
      const hay = `${p.name} ${p.sku} ${p.description || ""}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [products, deferredQ, categoryId]);

  const activeCategory = categories.find((c) => c.id === categoryId);
  const filtering = q !== deferredQ;

  return (
    <div className="space-y-5">
      <div className="catalog-toolbar sticky top-[4.25rem] z-20 -mx-1 space-y-3 rounded-[1.35rem] px-1 py-1 md:top-[4.5rem]">
        <div className="catalog-filter-panel grid gap-3 rounded-[1.35rem] p-3 md:grid-cols-[1fr_auto] md:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, SKU, or description…"
              className="rounded-xl border-slate-200/80 bg-white py-3 pl-10 pr-10 shadow-sm"
              aria-label="Search catalog"
            />
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          <p className="px-1 text-sm text-slate-500 md:text-right">
            <span className="font-semibold text-teal-900">{filtered.length}</span>
            {" of "}
            {products.length} products
            {activeCategory ? (
              <span className="text-slate-400"> · {activeCategory.name}</span>
            ) : null}
            {filtering ? (
              <span className="text-slate-400"> · filtering…</span>
            ) : null}
          </p>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setCategoryId("")}
            className={cn(
              "shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition",
              !categoryId
                ? "bg-teal-800 text-white shadow-md shadow-teal-900/20"
                : "border border-slate-200/80 bg-white/90 text-slate-700 hover:border-teal-300 hover:bg-teal-50"
            )}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() =>
                setCategoryId((prev) => (prev === c.id ? "" : c.id))
              }
              className={cn(
                "shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition",
                categoryId === c.id
                  ? "bg-teal-800 text-white shadow-md shadow-teal-900/20"
                  : "border border-slate-200/80 bg-white/90 text-slate-700 hover:border-teal-300 hover:bg-teal-50"
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {message ? (
        <div className="animate-pop flex items-start justify-between gap-3 rounded-2xl border border-teal-100 bg-gradient-to-r from-teal-50 to-white px-4 py-3 text-sm text-teal-950 shadow-sm">
          <p className="font-medium">{message}</p>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="shrink-0 rounded-lg p-1 text-teal-700/70 transition hover:bg-teal-100 hover:text-teal-950"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <Dialog
        open={!!requestFor}
        onClose={() => setRequestFor(null)}
        title={requestFor ? `Request ${requestFor.name}` : "Stock request"}
        description={
          requestFor
            ? `Available now: ${requestFor.stock_qty}. This does not place an order or reserve inventory.`
            : undefined
        }
        size="sm"
      >
        {requestFor ? (
          <StockRequestForm
            productId={requestFor.id}
            onDone={() => {
              setRequestFor(null);
              setMessage("Stock request submitted to Head/Admin.");
            }}
          />
        ) : null}
      </Dialog>

      {filtered.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="No matches"
          description="Try another search term or pick a different category."
          action={
            q || categoryId ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setQ("");
                  setCategoryId("");
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div
          className={cn(
            "grid gap-4 sm:grid-cols-2 xl:grid-cols-3",
            filtering && "opacity-70"
          )}
        >
          {filtered.map((product, index) => {
            const low = product.stock_qty <= product.low_stock_threshold;
            const out = product.stock_qty <= 0;
            const animate = index < 6;
            return (
              <article
                key={product.id}
                className={cn(
                  "product-card group flex flex-col overflow-hidden rounded-[1.35rem] border border-[var(--line)] bg-white shadow-[var(--shadow)]",
                  animate && index % 3 === 1 && "animate-rise-delay-1",
                  animate && index % 3 === 2 && "animate-rise-delay-2",
                  animate && index % 3 === 0 && "animate-rise"
                )}
              >
                <div className="relative overflow-hidden">
                  <ProductImage
                    path={product.image_path}
                    alt={product.name}
                    className="h-44 w-full rounded-none sm:h-48"
                    priority={index < 3}
                  />
                  <span
                    className={cn(
                      "absolute left-3 top-3 rounded-lg px-2.5 py-1 text-xs font-semibold shadow-sm",
                      out
                        ? "bg-red-500/90 text-white"
                        : low
                          ? "bg-amber-400/95 text-amber-950"
                          : "bg-white/90 text-emerald-800"
                    )}
                  >
                    {out
                      ? "Out of stock"
                      : low
                        ? `${product.stock_qty} left`
                        : `${product.stock_qty} in stock`}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div>
                    <h3 className="text-lg font-semibold leading-snug text-slate-900 sm:text-xl">
                      {product.name}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] tracking-wide text-slate-500">
                      {product.sku}
                    </p>
                  </div>
                  <p className="line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
                    {product.description || "No description"}
                  </p>
                  <p className="text-2xl font-semibold tracking-tight text-teal-800">
                    {formatINR(product.price)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <Button
                      type="button"
                      disabled={out}
                      className="flex-1 min-w-[7.5rem]"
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
                      <ShoppingCart className="h-4 w-4" />
                      Add to cart
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setRequestFor(product)}
                    >
                      Request
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
