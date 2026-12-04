import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/shared/app-shell";
import { CartProvider } from "@/components/distributor/cart-context";
import { countUnread } from "@/lib/db/notifications";

export const dynamic = "force-dynamic";

export default async function DistributorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser("DISTRIBUTOR");
  const unread = await countUnread(user.id);

  return (
    <CartProvider>
      <AppShell role="distributor" name={user.full_name} unread={unread}>
        {children}
      </AppShell>
    </CartProvider>
  );
}
