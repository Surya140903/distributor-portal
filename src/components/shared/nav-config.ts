import type { ElementType } from "react";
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

export type NavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  icon: ElementType;
  badge?: "notifications" | "cart";
};

export const adminNav: NavItem[] = [
  { href: "/admin", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/admin/inventory", label: "Inventory", shortLabel: "Stock", icon: Boxes },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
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

export const adminMobileNav: NavItem[] = [
  adminNav[0],
  adminNav[1],
  adminNav[2],
  adminNav[3],
  adminNav[5],
];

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
