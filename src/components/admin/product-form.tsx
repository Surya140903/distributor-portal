"use client";

import { useState, useTransition } from "react";
import { upsertProduct } from "@/actions/products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Category, Product } from "@/lib/types";

export function ProductForm({
  product,
  categories,
  onDone,
}: {
  product?: Product | null;
  categories: Category[];
  onDone?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-3"
      action={(fd) => {
        setError(null);
        startTransition(async () => {
          const result = await upsertProduct(fd);
          if (result.error) setError(result.error);
          else onDone?.();
        });
      }}
    >
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <input
        type="hidden"
        name="existing_image_path"
        value={product?.image_path || ""}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Name</label>
          <Input name="name" required defaultValue={product?.name || ""} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">SKU</label>
          <Input name="sku" required defaultValue={product?.sku || ""} />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Description</label>
        <Textarea
          name="description"
          rows={3}
          defaultValue={product?.description || ""}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Category</label>
          <select
            name="category_id"
            defaultValue={product?.category_id || ""}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Price (₹)</label>
          <Input
            name="price"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue={product?.price ?? 0}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Stock qty</label>
          <Input
            name="stock_qty"
            type="number"
            min="0"
            required
            defaultValue={product?.stock_qty ?? 0}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">
            Low stock threshold
          </label>
          <Input
            name="low_stock_threshold"
            type="number"
            min="0"
            defaultValue={product?.low_stock_threshold ?? 10}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Product image</label>
        <Input name="image" type="file" accept="image/*" />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={product?.is_active ?? true}
        />
        Active (visible to distributors)
      </label>

      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : product ? "Update product" : "Add product"}
      </Button>
    </form>
  );
}
