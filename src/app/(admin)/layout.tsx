import { requireAdmin } from "@/lib/auth";
import { AppShell } from "@/components/shared/app-shell";
import { countUnread, listNotifications } from "@/lib/db/notifications";
import { isAboveHead } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();
  const [unread, notifications] = await Promise.all([
    countUnread(user.id),
    listNotifications(user.id, 8),
  ]);

  return (
    <AppShell
      role="admin"
      userRole={user.role}
      canManagePayments={isAboveHead(user)}
      name={user.full_name}
      unread={unread}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
