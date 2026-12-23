"use client";

import { useState, useTransition } from "react";
import { createStockRequest } from "@/actions/stock-requests";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/validation";

export function StockRequestForm({
  productId,
  onDone,
}: {
  productId: string;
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
          const result = await createStockRequest(fd);
          if (result.error) setError(result.error);
          else onDone?.();
        });
      }}
    >
      <input type="hidden" name="product_id" value={productId} />
      <div>
        <label className="mb-1 block text-sm">Required quantity</label>
        <Input
          name="requested_qty"
          type="number"
          min="1"
          max={LIMITS.quantityMax}
          step="1"
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-sm">Message (optional)</label>
        <Textarea
          name="message"
          rows={2}
          maxLength={LIMITS.stockMessage}
          placeholder="Needed by Friday..."
        />
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Submitting..." : "Submit request"}
      </Button>
    </form>
  );
}
