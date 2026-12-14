import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number | string) {
  const value = typeof amount === "string" ? Number(amount) : amount;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function productImageUrl(path: string | null | undefined) {
  if (!path) return null;
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:") ||
    path.startsWith("/")
  ) {
    return path;
  }
  return `/uploads/products/${path}`;
}

export function whatsAppClickToChatUrl(phone: string, message: string) {
  const digits = phone.replace(/\D/g, "");
  const text = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${text}`;
}

export function downloadCsv(filename: string, rows: string[][]) {
  const escape = (cell: string) => {
    if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
    return cell;
  };
  const csv = rows.map((row) => row.map(escape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  new_order: "New order",
  order_status: "Order update",
  stock_request: "Stock request",
  stock_request_fulfilled: "Stock fulfilled",
  low_stock: "Low stock",
  restock: "Back in stock",
  price_change: "Price update",
  payment_confirmed: "Payment confirmed",
};

export function notificationHref(
  type: string,
  metadata: Record<string, unknown>,
  role: "ABOVE_HEAD" | "HEAD" | "DISTRIBUTOR"
): string | null {
  const orderId = metadata.order_id ? String(metadata.order_id) : null;
  const productId = metadata.product_id ? String(metadata.product_id) : null;
  const isAdmin = role === "HEAD" || role === "ABOVE_HEAD";

  if (orderId) {
    if (type === "payment_confirmed" && role === "DISTRIBUTOR") {
      return `/distributor/orders/${orderId}`;
    }
    return isAdmin
      ? `/admin/orders/${orderId}`
      : `/distributor/orders/${orderId}`;
  }
  if (type === "stock_request" || type === "stock_request_fulfilled") {
    return isAdmin
      ? "/admin/stock-requests"
      : "/distributor/stock-requests";
  }
  if ((type === "low_stock" || type === "restock") && isAdmin) {
    return productId
      ? `/admin/inventory?highlight=${productId}`
      : "/admin/inventory";
  }
  if ((type === "low_stock" || type === "restock") && role === "DISTRIBUTOR") {
    return "/distributor/catalog";
  }
  if (type === "price_change") {
    return isAdmin ? "/admin/inventory" : "/distributor/catalog";
  }
  if (type === "payment_confirmed" && isAdmin) {
    return "/admin/payments";
  }
  return null;
}
