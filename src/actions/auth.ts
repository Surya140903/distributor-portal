"use server";

import { redirect } from "next/navigation";
import { ensureSeeded } from "@/lib/db/seed";
import { findUserByLogin } from "@/lib/db/queries";
import { verifyPassword } from "@/lib/password";
import { homePathForRole, isAdminRole } from "@/lib/roles";
import {
  clearSessionCookie,
  setSessionCookie,
} from "@/lib/session";

export async function signIn(formData: FormData) {
  await ensureSeeded();

  const loginName = String(formData.get("login_name") || "").trim();
  const password = String(formData.get("password") || "");

  if (!loginName || !password) {
    return { error: "Login name and password are required." };
  }

  const user = await findUserByLogin(loginName);
  if (!user?.password_hash) {
    return { error: "Invalid login name or password." };
  }

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    return { error: "Invalid login name or password." };
  }

  if (!user.is_active) {
    return { error: "Your account is inactive. Contact the Head." };
  }

  await setSessionCookie({
    userId: user.id,
    loginName: user.login_name,
    role: user.role,
  });

  const next = String(formData.get("next") || "").trim();
  const adminOk = isAdminRole(user.role) && next.startsWith("/admin");
  const dealerOk =
    user.role === "DISTRIBUTOR" && next.startsWith("/distributor");
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") && (adminOk || dealerOk)
      ? next
      : null;

  redirect(safeNext || homePathForRole(user.role));
}

export async function signOut() {
  await clearSessionCookie();
  redirect("/login");
}
