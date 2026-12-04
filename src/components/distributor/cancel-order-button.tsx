"use client";

import { useTransition } from "react";
import { updateOrderStatus } from "@/actions/orders";
import { Button } from "@/components/ui/button";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="danger"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await updateOrderStatus(orderId, "cancelled");
        })
      }
    >
      {pending ? "Cancelling..." : "Cancel order"}
    </Button>
  );
}
