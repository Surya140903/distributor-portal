import type { ElementType } from "react";
import {
  Bell,
  Boxes,
  ClipboardList,
  IndianRupee,
  LayoutDashboard,
  PackageSearch,
  ShoppingCart,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import type { UserRole } from "@/lib/types";

export type NavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  icon: ElementType;
  badge?: "notifications" | "cart";
};

const adminBaseNav: NavItem[] = [
  { href: "/admin", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/admin/inventory", label: "Inventory", shortLabel: "Stock", icon: Boxes },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  {
    href: "/admin/receivables",
    label: "Receivables",
    shortLabel: "Dues",
    icon: IndianRupee,
  },
  {
    href: "/admin/stock-requests",
    label: "Stock Requests",
    shortLabel: "Requests",
    icon: PackageSearch,
  },
  { href: "/admin/distributors", label: "Dealers", shortLabel: "Dealers", icon: Users },
  {
    href: "/admin/notifications",
    label: "Notifications",
    shortLabel: "Alerts",
    icon: Bell,
    badge: "notifications",
  },
];

const paymentsNav: NavItem = {
  href: "/admin/payments",
  label: "Payments",
  shortLabel: "Pay",
  icon: Wallet,
};

export function getAdminNav(
  role: UserRole,
  opts?: { canManagePayments?: boolean }
): NavItem[] {
  const canManagePayments =
    opts?.canManagePayments ?? role === "ABOVE_HEAD";
  if (canManagePayments) {
    const nav = [...adminBaseNav];
    // Insert Payments after Receivables
    const recvIdx = nav.findIndex((i) => i.href === "/admin/receivables");
    nav.splice(recvIdx + 1, 0, paymentsNav);
    return nav;
  }
  return adminBaseNav;
}

export const adminNav = getAdminNav("HEAD");

export const distributorNav: NavItem[] = [
  { href: "/distributor", label: "Overview", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/distributor/catalog", label: "Products", shortLabel: "Shop", icon: Store },
  {
    href: "/distributor/cart",
    label: "Cart",
    icon: ShoppingCart,
    badge: "cart",
  },
  { href: "/distributor/orders", label: "My Orders", shortLabel: "Orders", icon: ClipboardList },
  {
    href: "/distributor/stock-requests",
    label: "Stock Requests",
    shortLabel: "Requests",
    icon: PackageSearch,
  },
  {
    href: "/distributor/notifications",
    label: "Notifications",
    shortLabel: "Alerts",
    icon: Bell,
    badge: "notifications",
  },
];

export function getAdminMobileNav(
  role: UserRole,
  opts?: { canManagePayments?: boolean }
): NavItem[] {
  const canManagePayments =
    opts?.canManagePayments ?? role === "ABOVE_HEAD";
  const nav = getAdminNav(role, { canManagePayments });
  return [
    nav[0],
    nav.find((i) => i.href === "/admin/orders")!,
    nav.find((i) => i.href === "/admin/receivables")!,
    canManagePayments
      ? nav.find((i) => i.href === "/admin/payments")!
      : nav.find((i) => i.href === "/admin/inventory")!,
    nav.find((i) => i.href === "/admin/notifications")!,
  ];
}

export const adminMobileNav = getAdminMobileNav("HEAD");

export const distributorMobileNav: NavItem[] = [
  distributorNav[0],
  distributorNav[1],
  distributorNav[2],
  distributorNav[3],
  distributorNav[5],
];

export function isNavActive(pathname: string, href: string) {
  if (pathname === href) return true;
  if (href === "/admin" || href === "/distributor") return false;
  return pathname.startsWith(href);
}
