import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/shared/app-shell";
import { CartProvider } from "@/components/distributor/cart-context";
import { countUnread, listNotifications } from "@/lib/db/notifications";

export const dynamic = "force-dynamic";

export default async function DistributorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser("DISTRIBUTOR");
  const [unread, notifications] = await Promise.all([
    countUnread(user.id),
    listNotifications(user.id, 8),
  ]);

  return (
    <CartProvider>
      <AppShell
        role="distributor"
        name={user.full_name}
        unread={unread}
        notifications={notifications}
      >
        {children}
      </AppShell>
    </CartProvider>
  );
}
