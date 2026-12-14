"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { boolToInt, execute, queryOne } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { findUserById, findUserByLogin } from "@/lib/db/queries";
import { hashPassword } from "@/lib/password";

async function defaultHeadId() {
  const head = await queryOne(
    `SELECT id FROM users WHERE role = 'HEAD' ORDER BY created_at ASC LIMIT 1`
  );
  return head ? String(head.id) : null;
}

export async function createDistributor(formData: FormData) {
  const actor = await requireAdmin();

  const fullName = String(formData.get("full_name") || "").trim();
  const loginName = String(formData.get("login_name") || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const companyName = String(formData.get("company_name") || "").trim() || null;
  const address = String(formData.get("address") || "").trim() || null;
  const password = String(formData.get("password") || "");
  const assignedHeadId = String(formData.get("head_id") || "").trim() || null;

  if (!fullName || !loginName || !password) {
    return { error: "Name, login name, and password are required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (await findUserByLogin(loginName)) {
    return { error: "Login name already exists." };
  }

  let headId: string | null =
    actor.role === "HEAD" ? actor.id : assignedHeadId || (await defaultHeadId());

  if (headId) {
    const head = await findUserById(headId);
    if (!head || head.role !== "HEAD") {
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
  const id = String(formData.get("id") || "");
  const fullName = String(formData.get("full_name") || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const companyName = String(formData.get("company_name") || "").trim() || null;
  const address = String(formData.get("address") || "").trim() || null;
  const isActive =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";

  if (!id || !fullName) return { error: "Dealer id and name are required." };

  const existing = await findUserById(id);
  if (!existing || existing.role !== "DISTRIBUTOR") {
    return { error: "Dealer not found." };
  }

  if (actor.role === "HEAD" && existing.head_id !== actor.id) {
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
  const existing = await findUserById(id);
  if (!existing || existing.role !== "DISTRIBUTOR") {
    return { error: "Dealer not found." };
  }

  if (actor.role === "HEAD" && existing.head_id !== actor.id) {
    return { error: "You can only manage dealers under your Head account." };
  }

  await execute(
    `UPDATE users SET is_active = ?, updated_at = ? WHERE id = ? AND role = 'DISTRIBUTOR'`,
    [boolToInt(isActive), nowIso(), id]
  );

  revalidatePath("/admin/distributors");
  return { success: true };
}
