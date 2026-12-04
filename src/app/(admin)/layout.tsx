import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/shared/app-shell";
import { countUnread } from "@/lib/db/notifications";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser("HEAD");
  const unread = await countUnread(user.id);

  return (
    <AppShell role="admin" name={user.full_name} unread={unread}>
      {children}
    </AppShell>
  );
}
