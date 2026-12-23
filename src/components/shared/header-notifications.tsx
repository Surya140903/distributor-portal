"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Bell } from "lucide-react";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notifications";
import {
  cn,
  formatDateTime,
  notificationHref,
  NOTIFICATION_TYPE_LABELS,
} from "@/lib/utils";
import type { Notification, UserRole } from "@/lib/types";

export function HeaderNotifications({
  notifications,
  unread,
  role,
}: {
  notifications: Notification[];
  unread: number;
  role: UserRole;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);
  const isAdmin = role === "HEAD" || role === "ABOVE_HEAD";
  const allHref = isAdmin ? "/admin/notifications" : "/distributor/notifications";
  const badge = unread > 99 ? "99+" : String(unread);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition",
          "hover:bg-slate-100 hover:text-slate-900",
          open && "bg-slate-100 text-slate-900"
        )}
        aria-label={
          unread > 0
            ? `${unread} unread notification${unread === 1 ? "" : "s"}`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell className="h-[22px] w-[22px]" strokeWidth={1.75} />
        {unread > 0 ? (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#d93025] px-[5px] text-[11px] font-bold leading-none text-white">
            {badge}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-[calc(100%+0.4rem)] z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_28px_rgba(0,0,0,0.18)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">
                {unread > 0 ? `${unread} unread` : "You're all caught up"}
              </p>
            </div>
            {unread > 0 ? (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await markAllNotificationsRead();
                  })
                }
                className="rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 disabled:opacity-50"
              >
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="max-h-[22rem] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto h-8 w-8 text-slate-300" strokeWidth={1.5} />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No notifications yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Order updates and alerts will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((n) => {
                  const href = notificationHref(n.type, n.metadata, role);
                  const typeLabel =
                    NOTIFICATION_TYPE_LABELS[n.type] ||
                    n.type.replace(/_/g, " ");
                  const unreadItem = !n.read_at;

                  const body = (
                    <div className="flex items-start gap-2.5">
                      <span
                        className={cn(
                          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                          unreadItem ? "bg-[#d93025]" : "bg-transparent"
                        )}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p
                            className={cn(
                              "truncate text-sm text-slate-900",
                              unreadItem ? "font-semibold" : "font-medium"
                            )}
                          >
                            {n.title}
                          </p>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                            {typeLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                          {n.body}
                        </p>
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          {formatDateTime(n.created_at)}
                        </p>
                      </div>
                    </div>
                  );

                  return (
                    <li key={n.id}>
                      {href ? (
                        <Link
                          href={href}
                          onClick={() => {
                            setOpen(false);
                            if (unreadItem) {
                              startTransition(async () => {
                                await markNotificationRead(n.id);
                              });
                            }
                          }}
                          className={cn(
                            "block px-4 py-3 transition hover:bg-slate-50",
                            unreadItem && "bg-rose-50/40"
                          )}
                        >
                          {body}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className={cn(
                            "block w-full px-4 py-3 text-left transition hover:bg-slate-50",
                            unreadItem && "bg-rose-50/40"
                          )}
                          onClick={() => {
                            if (unreadItem) {
                              startTransition(async () => {
                                await markNotificationRead(n.id);
                              });
                            }
                          }}
                        >
                          {body}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-slate-100 px-3.5 py-2.5">
            <Link
              href={allHref}
              onClick={() => setOpen(false)}
              className="block rounded-lg py-1.5 text-center text-sm font-semibold text-teal-700 transition hover:bg-teal-50"
            >
              View all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
