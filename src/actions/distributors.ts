"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { boolToInt, execute, queryOne } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { findUserById, findUserByLogin } from "@/lib/db/queries";
import { hashPassword } from "@/lib/password";
import { isScopedHead } from "@/lib/roles";
import {
  createDistributorSchema,
  parseOrError,
  updateDistributorSchema,
} from "@/lib/validation";

async function defaultHeadId() {
  const head = await queryOne(
    `SELECT id FROM users
     WHERE role = 'HEAD' AND COALESCE(is_above_head, 0) = 0
     ORDER BY created_at ASC LIMIT 1`
  );
  return head ? String(head.id) : null;
}

export async function createDistributor(formData: FormData) {
  const actor = await requireAdmin();

  const parsed = parseOrError(createDistributorSchema, {
    full_name: String(formData.get("full_name") || ""),
    login_name: String(formData.get("login_name") || ""),
    phone: String(formData.get("phone") || ""),
    company_name: String(formData.get("company_name") || ""),
    address: String(formData.get("address") || ""),
    password: String(formData.get("password") || ""),
    head_id: String(formData.get("head_id") || ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const {
    full_name: fullName,
    login_name: loginName,
    phone,
    company_name: companyName,
    address,
    password,
    head_id: assignedHeadId,
  } = parsed.data;

  if (await findUserByLogin(loginName)) {
    return { error: "Login name already exists." };
  }

  let headId: string | null = isScopedHead(actor)
    ? actor.id
    : assignedHeadId || (await defaultHeadId());

  if (headId) {
    const head = await findUserById(headId);
    if (!head || head.role !== "HEAD" || head.is_above_head) {
      return { error: "Selected Head account is invalid." };
    }
  }

  const stamp = nowIso();
  await execute(
    `INSERT INTO users (
      id, login_name, password_hash, phone_number, full_name,
      company_name, address, is_active, created_at, updated_at, role, head_id, is_above_head
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'DISTRIBUTOR', ?, 0)`,
    [
      newId(),
      loginName,
      await hashPassword(password),
      phone,
      fullName,
      companyName,
      address,
      stamp,
      stamp,
      headId,
    ]
  );

  revalidatePath("/admin/distributors");
  revalidatePath("/admin");
  return { success: true };
}

export async function updateDistributor(formData: FormData) {
  const actor = await requireAdmin();

  const parsed = parseOrError(updateDistributorSchema, {
    id: String(formData.get("id") || ""),
    full_name: String(formData.get("full_name") || ""),
    phone: String(formData.get("phone") || ""),
    company_name: String(formData.get("company_name") || ""),
    address: String(formData.get("address") || ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const {
    id,
    full_name: fullName,
    phone,
    company_name: companyName,
    address,
  } = parsed.data;

  const isActive =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";

  const existing = await findUserById(id);
  if (!existing || existing.role !== "DISTRIBUTOR") {
    return { error: "Dealer not found." };
  }

  if (isScopedHead(actor) && existing.head_id !== actor.id) {
    return { error: "You can only manage dealers under your Head account." };
  }

  await execute(
    `UPDATE users SET
      full_name = ?, phone_number = ?, company_name = ?, address = ?,
      is_active = ?, updated_at = ?
     WHERE id = ? AND role = 'DISTRIBUTOR'`,
    [
      fullName,
      phone,
      companyName,
      address,
      boolToInt(isActive),
      nowIso(),
      id,
    ]
  );

  revalidatePath("/admin/distributors");
  return { success: true };
}

export async function toggleDistributorActive(id: string, isActive: boolean) {
  const actor = await requireAdmin();
  if (!id?.trim()) return { error: "Dealer id is required." };

  const existing = await findUserById(id);
  if (!existing || existing.role !== "DISTRIBUTOR") {
    return { error: "Dealer not found." };
  }

  if (isScopedHead(actor) && existing.head_id !== actor.id) {
    return { error: "You can only manage dealers under your Head account." };
  }

  await execute(
    `UPDATE users SET is_active = ?, updated_at = ? WHERE id = ? AND role = 'DISTRIBUTOR'`,
    [boolToInt(isActive), nowIso(), id]
  );

  revalidatePath("/admin/distributors");
  return { success: true };
}

export async function deleteDistributor(id: string) {
  const actor = await requireAdmin();
  if (!id?.trim()) return { error: "Dealer id is required." };

  const existing = await findUserById(id);
  if (!existing || existing.role !== "DISTRIBUTOR") {
    return { error: "Dealer not found." };
  }

  if (isScopedHead(actor) && existing.head_id !== actor.id) {
    return { error: "You can only manage dealers under your Head account." };
  }

  if (existing.is_active) {
    return {
      error:
        "Deactivate the dealer first. Delete is only available when inactive.",
    };
  }

  const [orders, stockRequests, payments] = await Promise.all([
    queryOne(`SELECT COUNT(*) AS c FROM orders WHERE distributor_id = ?`, [id]),
    queryOne(
      `SELECT COUNT(*) AS c FROM stock_requests WHERE distributor_id = ?`,
      [id]
    ),
    queryOne(
      `SELECT COUNT(*) AS c FROM payments WHERE distributor_id = ?`,
      [id]
    ),
  ]);

  if (
    Number(orders?.c ?? 0) > 0 ||
    Number(stockRequests?.c ?? 0) > 0 ||
    Number(payments?.c ?? 0) > 0
  ) {
    return {
      error:
        "This dealer has orders or history, so it cannot be deleted. Keep the account deactivated.",
    };
  }

  // Clear nullable self-references, then remove notifications + user.
  await execute(
    `UPDATE inventory_transactions SET actor_id = NULL WHERE actor_id = ?`,
    [id]
  );
  await execute(`UPDATE orders SET cancelled_by = NULL WHERE cancelled_by = ?`, [
    id,
  ]);
  await execute(`DELETE FROM notifications WHERE user_id = ?`, [id]);
  await execute(`DELETE FROM users WHERE id = ? AND role = 'DISTRIBUTOR'`, [id]);

  revalidatePath("/admin/distributors");
  revalidatePath("/admin");
  return { success: true };
}
