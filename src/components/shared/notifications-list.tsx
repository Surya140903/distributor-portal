"use client";

import { useTransition } from "react";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notifications";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTime } from "@/lib/utils";
import type { Notification } from "@/lib/types";

export function NotificationsList({
  notifications,
}: {
  notifications: Notification[];
}) {
  const [pending, startTransition] = useTransition();

  if (!notifications.length) {
    return <EmptyState title="No notifications yet" />;
  }

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await markAllNotificationsRead();
          })
        }
      >
        Mark all read
      </Button>
      <div className="space-y-3">
        {notifications.map((n) => (
          <Card
            key={n.id}
            className={n.read_at ? "opacity-70" : "border-teal-200 bg-teal-50/40"}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">{n.title}</h3>
                <p className="mt-1 text-sm text-slate-700">{n.body}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {formatDateTime(n.created_at)} · {n.type}
                </p>
              </div>
              {!n.read_at ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      await markNotificationRead(n.id);
                    })
                  }
                >
                  Mark read
                </Button>
              ) : null}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
