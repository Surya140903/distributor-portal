"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useCartOptional } from "@/components/distributor/cart-context";
import {
  distributorMobileNav,
  getAdminMobileNav,
  isNavActive,
} from "@/components/shared/nav-config";
import type { UserRole } from "@/lib/types";

export function MobileNav({
  role,
  userRole,
  canManagePayments,
  unread = 0,
}: {
  role: "admin" | "distributor";
  userRole?: UserRole;
  canManagePayments?: boolean;
  unread?: number;
}) {
  const pathname = usePathname();
  const items =
    role === "admin"
      ? getAdminMobileNav(userRole ?? "HEAD", { canManagePayments })
      : distributorMobileNav;
  const cart = useCartOptional();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-teal-100/80 bg-white/90 shadow-[0_-8px_30px_rgba(15,118,110,0.08)] backdrop-blur-xl md:hidden">
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(pathname, item.href);
          const badge =
            item.badge === "notifications" && unread > 0
              ? unread
              : item.badge === "cart" && cart && cart.totalItems > 0
                ? cart.totalItems
                : null;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-medium transition",
                  active ? "text-teal-700" : "text-slate-500"
                )}
              >
                <span
                  className={cn(
                    "relative flex h-8 w-8 items-center justify-center rounded-xl",
                    active ? "bg-teal-100" : "bg-transparent"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {badge ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-slate-900">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  ) : null}
                </span>
                {item.shortLabel || item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
