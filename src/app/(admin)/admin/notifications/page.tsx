import { requireAdmin } from "@/lib/auth";
import { NotificationsList } from "@/components/shared/notifications-list";
import { PageHero } from "@/components/shared/page-hero";
import { listNotifications } from "@/lib/db/notifications";

export default async function AdminNotificationsPage() {
  const user = await requireAdmin();
  const notifications = await listNotifications(user.id);

  return (
    <div className="space-y-6">
      <PageHero
        title="Notifications"
        subtitle="New orders, stock requests, and system alerts — tap through to act."
      />
      <NotificationsList notifications={notifications} role={user.role} />
    </div>
  );
}
