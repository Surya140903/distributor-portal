"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PackageSearch,
  ShoppingCart,
  Store,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/actions/auth";

type NavItem = { href: string; label: string; icon: React.ElementType };

const adminNav: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/distributors", label: "Distributors", icon: Users },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/stock-requests", label: "Stock Requests", icon: PackageSearch },
  { href: "/admin/notifications", label: "Notifications", icon: Bell },
];

const distributorNav: NavItem[] = [
  { href: "/distributor/catalog", label: "Products", icon: Store },
  { href: "/distributor/cart", label: "Cart", icon: ShoppingCart },
  { href: "/distributor/orders", label: "My Orders", icon: ClipboardList },
  { href: "/distributor/stock-requests", label: "Stock Requests", icon: PackageSearch },
  { href: "/distributor/notifications", label: "Notifications", icon: Bell },
];

export function Sidebar({
  role,
  name,
  unread = 0,
}: {
  role: "admin" | "distributor";
  name: string;
  unread?: number;
}) {
  const pathname = usePathname();
  const items = role === "admin" ? adminNav : distributorNav;

  return (
    <aside className="relative flex h-full w-72 flex-col overflow-hidden border-r border-teal-950/50 bg-[#041512] text-slate-100">
      <div className="drift-a pointer-events-none absolute -left-16 top-8 h-52 w-52 rounded-full bg-teal-400/25 blur-3xl" />
      <div className="drift-b pointer-events-none absolute bottom-24 -right-10 h-44 w-44 rounded-full bg-amber-300/15 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.12)_1px,transparent_0)] [background-size:20px_20px]" />

      <div className="relative border-b border-white/10 px-5 py-7">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-teal-700 text-lg font-semibold text-white shadow-lg shadow-teal-950/50">
            R
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-teal-300/90">
              Riyaz
            </p>
            <h1 className="text-xl font-semibold text-white">
              {role === "admin" ? "Head Desk" : "Distributor"}
            </h1>
          </div>
        </div>
        <p className="mt-4 truncate rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-teal-50/85">
          {name}
        </p>
      </div>

      <nav className="relative flex-1 space-y-1.5 p-3">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/admin" &&
              item.href !== "/distributor/catalog" &&
              pathname.startsWith(item.href));
          const Icon = item.icon;
          const showBadge =
            item.label === "Notifications" && unread > 0 ? unread : null;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm transition duration-200",
                active
                  ? "bg-gradient-to-r from-teal-500 via-teal-500 to-teal-600 text-white shadow-lg shadow-teal-950/50"
                  : "text-slate-300 hover:bg-white/6 hover:text-white"
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-xl transition",
                  active
                    ? "bg-white/20"
                    : "bg-white/5 group-hover:bg-white/10"
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="flex-1 font-medium">{item.label}</span>
              {showBadge ? (
                <span className="rounded-xl bg-amber-300 px-2 py-0.5 text-[10px] font-bold text-slate-900">
                  {showBadge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <form action={signOut} className="relative border-t border-white/10 p-3">
        <button
          type="submit"
          className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </form>
    </aside>
  );
}
