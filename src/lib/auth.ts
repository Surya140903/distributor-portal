import { redirect } from "next/navigation";
import { ensureSeeded } from "@/lib/db/seed";
import { findUserById } from "@/lib/db/queries";
import { homePathForRole, isAdminRole, isAboveHead } from "@/lib/roles";
import { getSession } from "@/lib/session";
import type { User, UserRole } from "@/lib/types";

export async function requireUser(role?: UserRole): Promise<User> {
  await ensureSeeded();
  const session = await getSession();
  if (!session) redirect("/login");

  const user = await findUserById(session.userId);
  if (!user || !user.is_active) redirect("/login");

  if (role && user.role !== role) {
    redirect(
      isAdminRole(user.role) ? "/admin" : "/distributor/catalog"
    );
  }

  return user;
}

/** Head or Above Head Admin — shared admin portal access. */
export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) {
    redirect("/distributor/catalog");
  }
  return user;
}

/** Payment confirmation and mutation — Above Head Admin only. */
export async function requireAboveHead(): Promise<User> {
  const user = await requireUser();
  if (!isAboveHead(user.role)) {
    redirect(homePathForRole(user.role));
  }
  return user;
}
