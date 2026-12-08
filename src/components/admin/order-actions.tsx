"use client";

import { useState, useTransition } from "react";
import { updateOrderStatus } from "@/actions/orders";
import { Button } from "@/components/ui/button";
import { buildWhatsAppShareLink } from "@/lib/notifications";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/types";

const NEXT: Partial<
  Record<OrderStatus, { status: OrderStatus; label: string; destructive?: boolean }[]>
> = {
  pending: [
    { status: "accepted", label: "Accept" },
    { status: "rejected", label: "Reject", destructive: true },
    { status: "cancelled", label: "Cancel", destructive: true },
  ],
  accepted: [
    { status: "dispatched", label: "Mark dispatched" },
    { status: "cancelled", label: "Cancel", destructive: true },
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
  const [confirmStatus, setConfirmStatus] = useState<OrderStatus | null>(null);
  const actions = NEXT[status] || [];

  const waLink = distributorPhone
    ? buildWhatsAppShareLink(
        distributorPhone,
        `Order update: ${orderNumber}`,
        `Your order ${orderNumber} is now ${ORDER_STATUS_LABELS[status]}.`
      )
    : null;

  const runAction = (nextStatus: OrderStatus) => {
    setError(null);
    startTransition(async () => {
      const result = await updateOrderStatus(orderId, nextStatus);
      if (result.error) setError(result.error);
      setConfirmStatus(null);
    });
  };

  return (
    <div className="space-y-3">
      {confirmStatus ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-medium text-slate-900">
            Mark order as{" "}
            <strong>{ORDER_STATUS_LABELS[confirmStatus]}</strong>?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant={
                confirmStatus === "rejected" || confirmStatus === "cancelled"
                  ? "danger"
                  : "primary"
              }
              disabled={pending}
              onClick={() => runAction(confirmStatus)}
            >
              {pending ? "Updating..." : "Confirm"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setConfirmStatus(null)}
            >
              Back
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action.status}
              type="button"
              variant={action.destructive ? "danger" : "primary"}
              disabled={pending}
              onClick={() => setConfirmStatus(action.status)}
            >
              {action.label}
            </Button>
          ))}
          {waLink ? (
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              WhatsApp distributor
            </a>
          ) : null}
        </div>
      )}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <p className="text-xs text-slate-500">
        Accept keeps reserved stock (no second deduction). Reject/Cancel before
        dispatch restores inventory.
      </p>
    </div>
  );
}
