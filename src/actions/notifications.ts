"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  markAllNotificationsRead as markAll,
  markNotificationRead as markOne,
} from "@/lib/db/notifications";

export async function markNotificationRead(id: string) {
  const user = await requireUser();
  if (!id?.trim()) return { error: "Notification id is required." };
  await markOne(id, user.id);
  revalidatePath("/admin/notifications");
  revalidatePath("/distributor/notifications");
  revalidatePath("/admin");
  revalidatePath("/distributor");
  revalidatePath("/distributor/catalog");
  return { success: true };
}

export async function markAllNotificationsRead() {
  const user = await requireUser();
  await markAll(user.id);
  revalidatePath("/admin/notifications");
  revalidatePath("/distributor/notifications");
  revalidatePath("/admin");
  revalidatePath("/distributor");
  return { success: true };
}
