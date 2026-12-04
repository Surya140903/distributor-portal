import { queryOne } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeeded();
  await queryOne("SELECT 1 AS ok");
  return Response.json({ ok: true });
}
