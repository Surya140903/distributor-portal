"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  placeOrder as placeOrderDb,
  updateOrderStatus as updateStatusDb,
} from "@/lib/db/orders";
import type { OrderStatus } from "@/lib/types";

export async function placeOrder(
  items: { product_id: string; quantity: number }[],
  notes?: string
) {
  const user = await requireUser("DISTRIBUTOR");
  if (!items.length) return { error: "Cart is empty." };

  try {
    const order = await placeOrderDb(user.id, items, notes || null);
    revalidatePath("/distributor/orders");
    revalidatePath("/distributor/catalog");
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { success: true, order };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to place order." };
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const user = await requireUser();

  if (user.role === "DISTRIBUTOR" && status !== "cancelled") {
    return { error: "Distributors can only cancel pending orders." };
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
