"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { confirmOrderPayment } from "@/actions/payments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatINR } from "@/lib/utils";
import { LIMITS } from "@/lib/validation";

export function ConfirmPaymentForm({
  orderId,
  orderNumber,
  balanceDue,
  onDone,
}: {
  orderId: string;
  orderNumber: string;
  balanceDue: number;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [amount, setAmount] = useState(
    balanceDue > 0 ? String(balanceDue) : ""
  );

  function submit(formData: FormData) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await confirmOrderPayment(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setSuccess(
        `Payment of ${formatINR(Number(formData.get("amount")))} confirmed for ${orderNumber}.`
      );
      setAmount("");
      router.refresh();
      onDone?.();
    });
  }

  if (balanceDue <= 0) {
    return (
      <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        This order is fully paid.
      </p>
    );
  }

  return (
    <form action={submit} className="space-y-3">
      <input type="hidden" name="order_id" value={orderId} />
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Amount received
        </label>
        <Input
          name="amount"
          type="number"
          min="0.01"
          step="0.01"
          max={Math.min(balanceDue, LIMITS.priceValueMax)}
          required
          value={amount}
          onChange={(e) => {
            const next = e.target.value;
            if (next === "") {
              setAmount("");
              return;
            }
            const n = Number(next);
            if (!Number.isFinite(n) || n < 0) return;
            setAmount(next);
          }}
          placeholder={`Max ${balanceDue}`}
        />
        <p className="mt-1 text-xs text-slate-500">
          Balance due: {formatINR(balanceDue)}
        </p>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Note (optional)
        </label>
        <Textarea
          name="note"
          rows={2}
          maxLength={LIMITS.paymentNote}
          placeholder="UPI / cash / bank transfer reference"
        />
      </div>
      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {success}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Confirming…" : "Confirm payment"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => setAmount(String(balanceDue))}
        >
          Pay full balance
        </Button>
      </div>
    </form>
  );
}
