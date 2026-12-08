"use client";

import { useState, useTransition } from "react";
import { updateOrderStatus } from "@/actions/orders";
import { Button } from "@/components/ui/button";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!confirming) {
    return (
      <Button type="button" variant="danger" onClick={() => setConfirming(true)}>
        Cancel order
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-red-100 bg-red-50/60 p-4">
      <p className="text-sm font-medium text-red-900">
        Cancel this pending order? Reserved stock will be restored.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="danger"
          disabled={pending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              const result = await updateOrderStatus(orderId, "cancelled");
              if (result?.error) {
                setError(result.error);
                return;
              }
              setConfirming(false);
            });
          }}
        >
          {pending ? "Cancelling..." : "Yes, cancel"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => setConfirming(false)}
        >
          Keep order
        </Button>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
