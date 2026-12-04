import { requireUser } from "@/lib/auth";
import { NotificationsList } from "@/components/shared/notifications-list";
import { listNotifications } from "@/lib/db/notifications";

export default async function AdminNotificationsPage() {
  const user = await requireUser("HEAD");
  const notifications = await listNotifications(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Notifications</h1>
        <p className="mt-1 text-sm text-slate-600">
          New orders, stock requests, and system alerts.
        </p>
      </div>
      <NotificationsList notifications={notifications} />
    </div>
  );
}
