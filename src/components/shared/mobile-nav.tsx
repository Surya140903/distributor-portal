"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  PackageSearch,
  ShoppingCart,
  Store,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const adminItems = [
  { href: "/admin", icon: LayoutDashboard, label: "Home" },
  { href: "/admin/inventory", icon: Boxes, label: "Stock" },
  { href: "/admin/orders", icon: ClipboardList, label: "Orders" },
  { href: "/admin/distributors", icon: Users, label: "Dists" },
  { href: "/admin/notifications", icon: Bell, label: "Alerts" },
];

const distributorItems = [
  { href: "/distributor/catalog", icon: Store, label: "Shop" },
  { href: "/distributor/cart", icon: ShoppingCart, label: "Cart" },
  { href: "/distributor/orders", icon: ClipboardList, label: "Orders" },
  { href: "/distributor/stock-requests", icon: PackageSearch, label: "Requests" },
  { href: "/distributor/notifications", icon: Bell, label: "Alerts" },
];

export function MobileNav({ role }: { role: "admin" | "distributor" }) {
  const pathname = usePathname();
  const items = role === "admin" ? adminItems : distributorItems;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-teal-100/80 bg-white/90 shadow-[0_-8px_30px_rgba(15,118,110,0.08)] backdrop-blur-xl md:hidden">
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/admin" &&
              item.href !== "/distributor/catalog" &&
              pathname.startsWith(item.href));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-medium transition",
                  active ? "text-teal-700" : "text-slate-500"
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl",
                    active ? "bg-teal-100" : "bg-transparent"
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
