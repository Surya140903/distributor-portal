"use client";

import { useMemo, useState, useTransition } from "react";
import { applyPriceChanges } from "@/actions/products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatINR } from "@/lib/utils";
import type { Category, Product } from "@/lib/types";
import { LIMITS } from "@/lib/validation";

export function PriceChangeForm({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const [scope, setScope] = useState<"all" | "category" | "product">("all");
  const [changeType, setChangeType] = useState<"percent" | "amount" | "set">(
    "percent"
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active),
    [products]
  );

  const valueLabel =
    changeType === "percent"
      ? "Percent change (+/-)"
      : changeType === "amount"
        ? "Amount change ₹ (+/-)"
        : "New price ₹";

  return (
    <form
      className="space-y-4"
      action={(fd) => {
        setError(null);
        setSuccess(null);
        startTransition(async () => {
          const result = await applyPriceChanges(fd);
          if (result.error) setError(result.error);
          else {
            setSuccess(
              `Updated ${result.updated} product${result.updated === 1 ? "" : "s"}.`
            );
          }
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-sm font-medium">Apply to</label>
          <Select
            name="scope"
            value={scope}
            onChange={(e) =>
              setScope(e.target.value as "all" | "category" | "product")
            }
          >
            <option value="all">All active products</option>
            <option value="category">One category</option>
            <option value="product">One product</option>
          </Select>
        </div>

        {scope === "category" ? (
          <div>
            <label className="mb-1 block text-sm font-medium">Category</label>
            <Select name="category_id" required defaultValue="">
              <option value="" disabled>
                Select category
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        ) : null}

        {scope === "product" ? (
          <div>
            <label className="mb-1 block text-sm font-medium">Product</label>
            <Select name="product_id" required defaultValue="">
              <option value="" disabled>
                Select product
              </option>
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {formatINR(p.price)}
                </option>
              ))}
            </Select>
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-sm font-medium">Market cycle</label>
          <Select name="frequency" defaultValue="monthly">
            <option value="weekly">Weekly market update</option>
            <option value="monthly">Monthly market update</option>
            <option value="adhoc">One-off change</option>
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Change type</label>
          <Select
            name="change_type"
            value={changeType}
            onChange={(e) =>
              setChangeType(e.target.value as "percent" | "amount" | "set")
            }
          >
            <option value="percent">Percent (+/- %)</option>
            <option value="amount">Fixed amount (+/- ₹)</option>
            <option value="set">Set exact price</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">{valueLabel}</label>
          <Input
            name="value"
            type="number"
            step="0.01"
            min={-LIMITS.priceValueMax}
            max={LIMITS.priceValueMax}
            required
            placeholder={changeType === "percent" ? "e.g. 5 or -2" : "e.g. 50"}
          />
          <p className="mt-1 text-xs text-slate-500">
            Use a positive number to increase, negative to decrease (except set
            price).
          </p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Note (optional)</label>
          <Textarea
            name="note"
            rows={2}
            maxLength={LIMITS.note}
            placeholder="e.g. April market rate hike"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="notify_dealers" defaultChecked />
        Notify dealers about this price update
      </label>

      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {success}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Updating prices…" : "Apply price change"}
      </Button>
    </form>
  );
}
