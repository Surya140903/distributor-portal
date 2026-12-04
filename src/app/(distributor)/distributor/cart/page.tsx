import { CartClient } from "@/components/distributor/cart-client";
import { PageHero } from "@/components/shared/page-hero";

export default function CartPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHero
        title="Your cart"
        subtitle="Review quantities before placing your order. Stock reserves the moment you submit."
      />
      <CartClient />
    </div>
  );
}
