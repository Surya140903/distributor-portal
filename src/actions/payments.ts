"use server";

import { revalidatePath } from "next/cache";
import { requireAboveHead } from "@/lib/auth";
import { confirmPayment } from "@/lib/db/payments";
import { confirmPaymentSchema, parseOrError } from "@/lib/validation";

export async function confirmOrderPayment(formData: FormData) {
  const actor = await requireAboveHead();

  const parsed = parseOrError(confirmPaymentSchema, {
    order_id: String(formData.get("order_id") || ""),
    amount: formData.get("amount"),
    note: String(formData.get("note") || ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const { order_id: orderId, amount, note } = parsed.data;

  try {
    const result = await confirmPayment({
      orderId,
      amount,
      note,
      actor,
    });

    revalidatePath("/admin/payments");
    revalidatePath("/admin/receivables");
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin");
    revalidatePath("/distributor/orders");
    revalidatePath(`/distributor/orders/${orderId}`);
    revalidatePath("/distributor");

    return { success: true as const, result };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to confirm payment.",
    };
  }
}
