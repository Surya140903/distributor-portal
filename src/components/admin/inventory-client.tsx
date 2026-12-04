"use client";

import { useState } from "react";
import { ProductForm } from "@/components/admin/product-form";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Category, Product } from "@/lib/types";

export function InventoryClient({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const [editing, setEditing] = useState<Product | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => { setShowCreate(true); setEditing(null); }}>
          Add product
        </Button>
        {products.map((p) => (
          <Button
            key={p.id}
            type="button"
            variant="outline"
            onClick={() => {
              setEditing(p);
              setShowCreate(false);
            }}
          >
            Edit {p.sku}
          </Button>
        ))}
      </div>

      {(showCreate || editing) && (
        <Card>
          <h2 className="mb-3 text-lg font-semibold">
            {editing ? `Edit ${editing.name}` : "New product"}
          </h2>
          <ProductForm
            product={editing}
            categories={categories}
            onDone={() => {
              setEditing(null);
              setShowCreate(false);
            }}
          />
        </Card>
      )}
    </div>
  );
}
