import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";

export const dynamic = "force-dynamic";

/** Lightweight ping to keep the process/DB warm. */
export async function GET() {
  await ensureSeeded();
  getDb().prepare("SELECT 1 AS ok").get();
  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
