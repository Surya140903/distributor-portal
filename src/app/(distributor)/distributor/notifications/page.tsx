import { requireUser } from "@/lib/auth";
import { NotificationsList } from "@/components/shared/notifications-list";
import { listNotifications } from "@/lib/db/notifications";

export default async function DistributorNotificationsPage() {
  const user = await requireUser("DISTRIBUTOR");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Notifications</h1>
        <p className="mt-1 text-sm text-slate-600">
          Order updates, low stock alerts, and restock news.
        </p>
      </div>
      <NotificationsList notifications={await listNotifications(user.id)} />
    </div>
  );
}
