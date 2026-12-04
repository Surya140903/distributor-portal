"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb, boolToInt } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { findUserById, findUserByLogin } from "@/lib/db/queries";
import { hashPassword } from "@/lib/password";

export async function createDistributor(formData: FormData) {
  await requireUser("HEAD");

  const fullName = String(formData.get("full_name") || "").trim();
  const loginName = String(formData.get("login_name") || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const companyName = String(formData.get("company_name") || "").trim() || null;
  const address = String(formData.get("address") || "").trim() || null;
  const password = String(formData.get("password") || "");

  if (!fullName || !loginName || !password) {
    return { error: "Name, login name, and password are required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (findUserByLogin(loginName)) {
    return { error: "Login name already exists." };
  }

  const stamp = nowIso();
  getDb()
    .prepare(
      `INSERT INTO users (
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'DISTRIBUTOR')`
    )
    .run(
      newId(),
      loginName,
      await hashPassword(password),
      phone,
      fullName,
      companyName,
      address,
      stamp,
      stamp
    );

  revalidatePath("/admin/distributors");
  revalidatePath("/admin");
  return { success: true };
}

export async function updateDistributor(formData: FormData) {
  await requireUser("HEAD");
  const id = String(formData.get("id") || "");
  const fullName = String(formData.get("full_name") || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const companyName = String(formData.get("company_name") || "").trim() || null;
  const address = String(formData.get("address") || "").trim() || null;
  const isActive =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";

  if (!id || !fullName) return { error: "Distributor id and name are required." };

  const existing = findUserById(id);
  if (!existing || existing.role !== "DISTRIBUTOR") {
    return { error: "Distributor not found." };
  }

  // Never allow role changes via this form
  getDb()
    .prepare(
      `UPDATE users SET
        full_name = ?, phone_number = ?, company_name = ?, address = ?,
        is_active = ?, updated_at = ?
       WHERE id = ? AND role = 'DISTRIBUTOR'`
    )
    .run(
      fullName,
      phone,
      companyName,
      address,
      boolToInt(isActive),
      nowIso(),
      id
    );

  revalidatePath("/admin/distributors");
  return { success: true };
}

export async function toggleDistributorActive(id: string, isActive: boolean) {
  await requireUser("HEAD");
  const existing = findUserById(id);
  if (!existing || existing.role !== "DISTRIBUTOR") {
    return { error: "Distributor not found." };
  }

  getDb()
    .prepare(
      `UPDATE users SET is_active = ?, updated_at = ? WHERE id = ? AND role = 'DISTRIBUTOR'`
    )
    .run(boolToInt(isActive), nowIso(), id);

  revalidatePath("/admin/distributors");
  return { success: true };
}
