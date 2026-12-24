"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { PackagePlus, Pencil, Plus, Search } from "lucide-react";
import { ProductForm } from "@/components/admin/product-form";
import { RestockForm } from "@/components/admin/restock-form";
import { ProductImage } from "@/components/shared/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatINR } from "@/lib/utils";
import type { Category, Product } from "@/lib/types";

export function InventoryClient({
  products,
  categories,
  highlightId,
}: {
  products: Product[];
  categories: Category[];
  highlightId?: string;
}) {
  const [editing, setEditing] = useState<Product | null>(null);
  const [restocking, setRestocking] = useState<Product | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === "low" && p.stock_qty > p.low_stock_threshold) return false;
      if (stockFilter === "out" && p.stock_qty !== 0) return false;
      if (statusFilter === "active" && !p.is_active) return false;
      if (statusFilter === "inactive" && p.is_active) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categories?.name?.toLowerCase().includes(q)
      );
    });
  }, [products, deferredQuery, stockFilter, statusFilter]);

  useEffect(() => {
    if (!highlightId) return;
    const el = document.getElementById(`product-${highlightId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightId, filtered]);

  function closeProductDialog() {
    setEditing(null);
    setShowCreate(false);
  }

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Products</h2>
            <p className="text-sm text-slate-500">
              {filtered.length} of {products.length} shown
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setShowCreate(true);
              setEditing(null);
            }}
          >
            <Plus className="h-4 w-4" />
            Add product
          </Button>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, SKU, category…"
              className="pl-9"
            />
          </div>
          <Select
            value={stockFilter}
            onChange={(e) =>
              setStockFilter(e.target.value as "all" | "low" | "out")
            }
          >
            <option value="all">All stock levels</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "inactive")
            }
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </Select>
        </div>
      </Card>

      <Dialog
        open={showCreate || !!editing}
        onClose={closeProductDialog}
        title={editing ? `Edit ${editing.name}` : "New product"}
        description={
          editing
            ? "Update product details, pricing, and stock."
            : "Add a product to the catalog."
        }
        size="lg"
      >
        <ProductForm
          key={editing?.id || "new-product"}
          product={editing}
          categories={categories}
          onDone={closeProductDialog}
        />
      </Dialog>

      <Dialog
        open={!!restocking}
        onClose={() => setRestocking(null)}
        title={restocking ? `Restock ${restocking.name}` : "Restock"}
        description={
          restocking
            ? `Current stock: ${restocking.stock_qty}. Add units to inventory.`
            : undefined
        }
        size="sm"
      >
        {restocking ? (
          <RestockForm
            key={restocking.id}
            productId={restocking.id}
            onDone={() => setRestocking(null)}
          />
        ) : null}
      </Dialog>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((product, index) => {
          const low = product.stock_qty <= product.low_stock_threshold;
          const highlighted = highlightId === product.id;
          return (
            <Card
              key={product.id}
              id={`product-${product.id}`}
              className={`product-card space-y-3 overflow-hidden p-3 ${
                highlighted ? "ring-2 ring-amber-400 ring-offset-2" : ""
              }`}
            >
              <ProductImage
                path={product.image_path}
                alt={product.name}
                className="product-media h-44 w-full"
                priority={index < 3}
              />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{product.name}</h3>
                  <p className="text-xs text-slate-500">
                    {product.sku}
                    {product.categories?.name
                      ? ` · ${product.categories.name}`
                      : ""}
                  </p>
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
                    low
                      ? "rounded-lg bg-amber-100 px-2 py-0.5 font-semibold text-amber-800"
                      : "text-slate-600"
                  }
                >
                  Stock: {product.stock_qty}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setEditing(product);
                    setShowCreate(false);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setRestocking(product)}
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  Restock
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <Card className="py-10 text-center text-sm text-slate-500">
          No products match your filters.
        </Card>
      ) : null}
    </div>
  );
}
