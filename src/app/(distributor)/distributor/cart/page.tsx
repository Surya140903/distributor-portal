import { CartClient } from "@/components/distributor/cart-client";

export default function CartPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Cart</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review quantities before placing your order.
        </p>
      </div>
      <CartClient />
    </div>
  );
}
