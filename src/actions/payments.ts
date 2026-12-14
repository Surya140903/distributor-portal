"use server";

import { revalidatePath } from "next/cache";
import { requireAboveHead } from "@/lib/auth";
import { confirmPayment } from "@/lib/db/payments";

export async function confirmOrderPayment(formData: FormData) {
  const actor = await requireAboveHead();

  const orderId = String(formData.get("order_id") || "").trim();
  const amountRaw = String(formData.get("amount") || "").trim();
  const note = String(formData.get("note") || "").trim() || null;
  const amount = Number(amountRaw);

  if (!orderId) return { error: "Order is required." };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "Enter a valid payment amount greater than zero." };
  }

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
