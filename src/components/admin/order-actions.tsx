"use client";

import { useState, useTransition } from "react";
import { updateOrderStatus } from "@/actions/orders";
import { Button } from "@/components/ui/button";
import { buildWhatsAppShareLink } from "@/lib/notifications";
import type { OrderStatus } from "@/lib/types";

const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }[]>> = {
  pending: [
    { status: "accepted", label: "Accept" },
    { status: "rejected", label: "Reject" },
    { status: "cancelled", label: "Cancel" },
  ],
  accepted: [
    { status: "dispatched", label: "Mark dispatched" },
    { status: "cancelled", label: "Cancel" },
  ],
  dispatched: [{ status: "delivered", label: "Mark delivered" }],
};

export function OrderActions({
  orderId,
  status,
  orderNumber,
  distributorPhone,
}: {
  orderId: string;
  status: OrderStatus;
  orderNumber: string;
  distributorPhone?: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const actions = NEXT[status] || [];

  const waLink = distributorPhone
    ? buildWhatsAppShareLink(
        distributorPhone,
        `Order update: ${orderNumber}`,
        `Your order ${orderNumber} is now ${status}.`
      )
    : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.status}
            type="button"
            variant={
              action.status === "rejected" || action.status === "cancelled"
                ? "danger"
                : "primary"
            }
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await updateOrderStatus(orderId, action.status);
                if (result.error) setError(result.error);
              });
            }}
          >
            {action.label}
          </Button>
        ))}
        {waLink ? (
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800"
          >
            WhatsApp distributor
          </a>
        ) : null}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <p className="text-xs text-slate-500">
        Accept keeps reserved stock (no second deduction). Reject/Cancel before
        dispatch restores inventory.
      </p>
    </div>
  );
}
