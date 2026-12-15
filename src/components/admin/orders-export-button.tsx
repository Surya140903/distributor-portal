"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/utils";
import { ORDER_STATUS_LABELS, type Order } from "@/lib/types";

export function OrdersExportButton({ orders }: { orders: Order[] }) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        const rows = [
          [
            "Order number",
            "Dealer",
            "Phone",
            "Status",
            "Total",
            "Items",
            "Created at",
          ],
          ...orders.map((o) => [
            o.order_number,
            o.users?.full_name || "",
            o.users?.phone_number || "",
            ORDER_STATUS_LABELS[o.status],
            String(o.total_amount),
            (o.order_items || [])
              .map((i) => `${i.product_name} x${i.quantity}`)
              .join("; "),
            o.created_at,
          ]),
        ];
        downloadCsv(
          `universal-pipes-orders-${new Date().toISOString().slice(0, 10)}.csv`,
          rows
        );
      }}
    >
      <Download className="h-4 w-4" />
      Export CSV
    </Button>
  );
}
