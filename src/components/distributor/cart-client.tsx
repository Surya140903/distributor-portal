"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart } from "lucide-react";
import { placeOrder } from "@/actions/orders";
import { useCart } from "@/components/distributor/cart-context";
import { ProductImage } from "@/components/shared/product-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR } from "@/lib/utils";
import { LIMITS } from "@/lib/validation";

export function CartClient() {
  const { items, updateQuantity, removeItem, clear, totalAmount, totalItems } =
    useCart();
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  if (!items.length) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Browse products and add items to place an order."
        icon={ShoppingCart}
        action={
          <Link
            href="/distributor/catalog"
            className="inline-flex rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Browse catalog
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        {totalItems} item{totalItems === 1 ? "" : "s"} in cart
      </p>

      {items.map((item) => (
        <Card key={item.productId} className="flex flex-col gap-3 sm:flex-row">
          <div className="w-full sm:w-28">
            <ProductImage
              path={item.imagePath}
              alt={item.name}
              className="h-24 w-full"
            />
          </div>
          <div className="flex-1 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{item.name}</h3>
                <p className="text-xs text-slate-500">
                  {item.sku} · Available {item.stockQty}
                </p>
              </div>
              <p className="font-medium">
                {formatINR(item.price * item.quantity)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="number"
                min={1}
                max={item.stockQty}
                step={1}
                value={item.quantity}
                className="w-24"
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") return;
                  const qty = Number(raw);
                  if (!Number.isInteger(qty) || qty < 0) {
                    setError("Quantity must be a whole number.");
                    return;
                  }
                  const result = updateQuantity(item.productId, qty);
                  if (!result.ok) setError(result.error || null);
                  else setError(null);
                }}
              />
              <Button
                type="button"
                variant="ghost"
                onClick={() => removeItem(item.productId)}
              >
                Remove
              </Button>
            </div>
          </div>
        </Card>
      ))}

      <Card className="space-y-3 border-teal-100 bg-gradient-to-br from-white to-teal-50/40">
        <label className="block text-sm font-medium">Order notes</label>
        <Input
          value={notes}
          maxLength={LIMITS.orderNotes}
          onChange={(e) => setNotes(e.target.value.slice(0, LIMITS.orderNotes))}
          placeholder="Optional delivery note"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-semibold">Total {formatINR(totalAmount)}</p>
          <Button
            type="button"
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await placeOrder(
                  items.map((i) => ({
                    product_id: i.productId,
                    quantity: i.quantity,
                  })),
                  notes || undefined
                );
                if (result.error) {
                  setError(result.error);
                  return;
                }
                clear();
                router.push(
                  result.order?.id
                    ? `/distributor/orders/${result.order.id}`
                    : "/distributor/orders"
                );
                router.refresh();
              });
            }}
          >
            {pending ? "Placing order..." : "Place order"}
          </Button>
        </div>
        {error ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : (
          <p className="text-xs text-slate-500">
            Placing an order reserves stock immediately. You cannot order more
            than available quantity — use Request Stock instead.
          </p>
        )}
      </Card>
    </div>
  );
}
