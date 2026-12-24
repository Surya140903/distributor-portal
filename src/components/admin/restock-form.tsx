"use client";

import { useState, useTransition } from "react";
import { restockProduct } from "@/actions/products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIMITS } from "@/lib/validation";

export function RestockForm({
  productId,
  onDone,
}: {
  productId: string;
  onDone?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      action={(fd) => {
        setError(null);
        setSuccess(false);
        startTransition(async () => {
          const result = await restockProduct(fd);
          if (result.error) setError(result.error);
          else {
            setSuccess(true);
            onDone?.();
          }
        });
      }}
    >
      <input type="hidden" name="product_id" value={productId} />
      <div>
        <label className="mb-1 block text-xs text-slate-500">Add stock</label>
        <Input
          name="quantity"
          type="number"
          min="1"
          max={LIMITS.quantityMax}
          step="1"
          required
          className="w-28"
          placeholder="Qty"
        />
      </div>
      <div className="flex-1">
        <label className="mb-1 block text-xs text-slate-500">Note</label>
        <Input name="note" maxLength={LIMITS.note} placeholder="Optional" />
      </div>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "..." : "Restock"}
      </Button>
      {error ? <p className="w-full text-xs text-red-600">{error}</p> : null}
      {success ? (
        <p className="w-full text-xs text-emerald-700">Stock updated.</p>
      ) : null}
    </form>
  );
}
