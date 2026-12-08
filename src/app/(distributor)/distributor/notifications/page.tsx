import { requireUser } from "@/lib/auth";
import { NotificationsList } from "@/components/shared/notifications-list";
import { PageHero } from "@/components/shared/page-hero";
import { listNotifications } from "@/lib/db/notifications";

export default async function DistributorNotificationsPage() {
  const user = await requireUser("DISTRIBUTOR");
  return (
    <div className="space-y-6">
      <PageHero
        title="Notifications"
        subtitle="Order updates, low stock alerts, and restock news."
      />
      <NotificationsList
        notifications={await listNotifications(user.id)}
        role="DISTRIBUTOR"
      />
    </div>
  );
}
