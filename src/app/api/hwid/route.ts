import { NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { getSession } from "@/lib/auth";
import { getHwidBinding, resetHwid } from "@/lib/hwid";

export const dynamic = "force-dynamic";

/** Current HWID binding of the logged-in account. */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const db = await getDb();
  const binding = await getHwidBinding(db, session.userId);
  return NextResponse.json({ hwid: binding?.hwid ?? null, boundAt: binding?.boundAt ?? null });
}

/** Resets the caller's own HWID binding — the next loader login binds the new PC. */
export async function DELETE() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const db = await getDb();
  await resetHwid(db, session.userId);
  return NextResponse.json({ success: true });
}
