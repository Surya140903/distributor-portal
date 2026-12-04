import { redirect } from "next/navigation";
import { ensureSeeded } from "@/lib/db/seed";
import { findUserById } from "@/lib/db/queries";
import { getSession } from "@/lib/session";
import type { User, UserRole } from "@/lib/types";

export async function requireUser(role?: UserRole): Promise<User> {
  await ensureSeeded();
  const session = await getSession();
  if (!session) redirect("/login");

  const user = await findUserById(session.userId);
  if (!user || !user.is_active) redirect("/login");

  if (role && user.role !== role) {
    redirect(user.role === "HEAD" ? "/admin" : "/distributor/catalog");
  }

  return user;
}
