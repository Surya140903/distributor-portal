import Link from "next/link";
import {
  Bell,
  ClipboardList,
  PackageSearch,
  ShoppingBag,
  Store,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHero } from "@/components/shared/page-hero";
import { SectionHeader } from "@/components/shared/section-header";
import { countUnread } from "@/lib/db/notifications";
import { getDistributorPaymentStats } from "@/lib/db/payments";
import { getDistributorDashboardStats } from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { orderBalanceDue } from "@/lib/types";

export default async function DistributorOverviewPage() {
  const user = await requireUser("DISTRIBUTOR");
  const [stats, paymentStats, unread] = await Promise.all([
    getDistributorDashboardStats(user.id),
    getDistributorPaymentStats(user.id),
    countUnread(user.id),
  ]);

  const tiles = [
    {
      label: "Open orders",
      value: stats.openOrders,
      href: "/distributor/orders",
      icon: ClipboardList,
      tone: "stat-tile-amber",
    },
    {
      label: "Balance due",
      value: formatINR(paymentStats.totalOutstanding),
      href: "/distributor/orders",
      icon: Store,
      tone: "stat-tile-amber",
      isText: true,
    },
    {
      label: "Amount paid",
      value: formatINR(paymentStats.totalReceived),
      href: "/distributor/orders",
      icon: ShoppingBag,
      tone: "",
      isText: true,
    },
    {
      label: "Open stock asks",
      value: stats.openRequests,
      href: "/distributor/stock-requests",
      icon: PackageSearch,
      tone: "",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHero
        title={`Welcome, ${user.full_name.split(" ")[0]}`}
        subtitle="Your orders, stock requests, and alerts — ready when you need them."
        action={
          <Link
            href="/distributor/catalog"
            className="inline-flex items-center rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
          >
            Browse catalog
          </Link>
        }
      />

      {unread > 0 ? (
        <Link href="/distributor/notifications">
          <Card className="list-row flex items-center gap-3 border-amber-200 bg-gradient-to-r from-amber-50 to-white">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <Bell className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-slate-900">
                {unread} unread notification{unread === 1 ? "" : "s"}
              </p>
              <p className="text-sm text-slate-600">
                Order updates and restock alerts are waiting.
              </p>
            </div>
          </Card>
        </Link>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile, i) => {
          const Icon = tile.icon;
          return (
            <Link key={tile.label} href={tile.href}>
              <Card
                className={`stat-tile ${tile.tone} ${
                  i === 1
                    ? "animate-rise-delay-1"
                    : i === 2
                      ? "animate-rise-delay-2"
                      : i === 3
                        ? "animate-rise-delay-3"
                        : "animate-rise"
                }`}
              >
                <div className="relative z-10 flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-500">{tile.label}</p>
                    <p
                      className={`mt-2 font-semibold text-teal-950 ${
                        tile.isText ? "text-2xl" : "text-4xl"
                      }`}
                    >
                      {tile.value}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="animate-rise">
          <SectionHeader
            title="Recent orders"
            action={
              <Link
                href="/distributor/orders"
                className="text-sm font-medium text-teal-700 hover:text-teal-900"
              >
                View all
              </Link>
            }
          />
          <div className="space-y-2.5">
            {stats.recentOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center">
                <p className="font-medium text-slate-800">No orders yet</p>
                <p className="mt-1 text-sm text-slate-500">
                  Start from the product catalog.
                </p>
                <Link
                  href="/distributor/catalog"
                  className="mt-3 inline-block text-sm font-semibold text-teal-700"
                >
                  Open catalog →
                </Link>
              </div>
            ) : (
              stats.recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/distributor/orders/${order.id}`}
                  className="list-row flex items-center justify-between rounded-2xl border border-slate-100 px-3.5 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {order.order_number}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(order.created_at)}
                    </p>
                  </div>
                  <div className="space-y-1 text-right">
                    <StatusBadge status={order.status} />
                    {!["rejected", "cancelled"].includes(order.status) ? (
                      <div className="flex justify-end">
                        <PaymentStatusBadge status={order.payment_status} />
                      </div>
                    ) : null}
                    <p className="text-sm font-semibold text-slate-900">
                      {formatINR(order.total_amount)}
                    </p>
                    {!["rejected", "cancelled"].includes(order.status) ? (
                      <p className="text-xs text-amber-800">
                        Due {formatINR(orderBalanceDue(order))}
                      </p>
                    ) : null}
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="animate-rise-delay-1">
          <SectionHeader title="Quick actions" />
          <div className="grid gap-3">
            {[
              {
                href: "/distributor/catalog",
                title: "Browse products",
                detail: "Add items and place a new order",
              },
              {
                href: "/distributor/cart",
                title: "Review cart",
                detail: "Check quantities before checkout",
              },
              {
                href: "/distributor/stock-requests",
                title: "Stock requests",
                detail: "Track asks when inventory is short",
              },
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="list-row rounded-2xl border border-slate-100 px-4 py-3.5"
              >
                <p className="font-semibold text-slate-900">{action.title}</p>
                <p className="mt-0.5 text-sm text-slate-500">{action.detail}</p>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
