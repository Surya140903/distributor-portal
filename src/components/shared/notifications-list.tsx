"use client";

import Link from "next/link";
import { useTransition } from "react";
import { ArrowRight, Bell } from "lucide-react";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notifications";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import {
  formatDateTime,
  notificationHref,
  NOTIFICATION_TYPE_LABELS,
} from "@/lib/utils";
import type { Notification } from "@/lib/types";

export function NotificationsList({
  notifications,
  role,
}: {
  notifications: Notification[];
  role: "ABOVE_HEAD" | "HEAD" | "DISTRIBUTOR";
}) {
  const [pending, startTransition] = useTransition();

  if (!notifications.length) {
    return (
      <EmptyState
        title="No notifications yet"
        description="Order updates, stock alerts, and requests will show up here."
        icon={Bell}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {notifications.filter((n) => !n.read_at).length} unread
        </p>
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
      </div>
      <div className="space-y-3">
        {notifications.map((n) => {
          const href = notificationHref(n.type, n.metadata, role);
          const typeLabel =
            NOTIFICATION_TYPE_LABELS[n.type] || n.type.replace(/_/g, " ");

          return (
            <Card
              key={n.id}
              className={
                n.read_at
                  ? "opacity-75"
                  : "border-teal-200 bg-gradient-to-br from-teal-50/70 to-white"
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{n.title}</h3>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                      {typeLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{n.body}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {formatDateTime(n.created_at)}
                  </p>
                  {href ? (
                    <Link
                      href={href}
                      onClick={() => {
                        if (!n.read_at) {
                          startTransition(async () => {
                            await markNotificationRead(n.id);
                          });
                        }
                      }}
                      className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900"
                    >
                      Open related item
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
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
          );
        })}
      </div>
    </div>
  );
}
