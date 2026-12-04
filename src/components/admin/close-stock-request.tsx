"use client";

import { useTransition } from "react";
import { closeStockRequest } from "@/actions/stock-requests";
import { Button } from "@/components/ui/button";

export function CloseStockRequestButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await closeStockRequest(id);
        })
      }
    >
      Close request
    </Button>
  );
}
