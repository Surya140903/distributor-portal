"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  placeOrder as placeOrderDb,
  updateOrderStatus as updateStatusDb,
} from "@/lib/db/orders";
import type { OrderStatus } from "@/lib/types";
import { parseOrError, placeOrderSchema } from "@/lib/validation";

export async function placeOrder(
  items: { product_id: string; quantity: number }[],
  notes?: string
) {
  const user = await requireUser("DISTRIBUTOR");
  const parsed = parseOrError(placeOrderSchema, {
    items,
    notes: notes ?? "",
  });
  if (!parsed.ok) return { error: parsed.error };

  try {
    const order = await placeOrderDb(
      user.id,
      parsed.data.items,
      parsed.data.notes
    );
    revalidatePath("/distributor/orders");
    revalidatePath("/distributor/catalog");
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { success: true, order };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to place order." };
  }
}

const ALLOWED_STATUSES: OrderStatus[] = [
  "pending",
  "accepted",
  "dispatched",
  "delivered",
  "rejected",
  "cancelled",
];

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const user = await requireUser();

  if (!orderId?.trim()) return { error: "Order id is required." };
  if (!ALLOWED_STATUSES.includes(status)) {
    return { error: "Invalid order status." };
  }

  if (user.role === "DISTRIBUTOR" && status !== "cancelled") {
    return { error: "Dealers can only cancel pending orders." };
  }

  try {
    await updateStatusDb(orderId, status, user.id, user.role);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to update order status.",
    };
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  revalidatePath("/distributor/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath(`/distributor/orders/${orderId}`);
  return { success: true };
}
