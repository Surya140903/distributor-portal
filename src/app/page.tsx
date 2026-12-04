import { redirect } from "next/navigation";
import { ensureSeeded } from "@/lib/db/seed";
import { findUserById } from "@/lib/db/queries";
import { getSession } from "@/lib/session";

export default async function HomePage() {
  await ensureSeeded();
  const session = await getSession();
  if (!session) redirect("/login");

  const user = findUserById(session.userId);
  redirect(user?.role === "HEAD" ? "/admin" : "/distributor/catalog");
}
