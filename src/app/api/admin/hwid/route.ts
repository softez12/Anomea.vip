import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import { users } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";
import { resetHwid } from "@/lib/hwid";

/** Owner resets the HWID binding of any account (himself included). Body: { userId } */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const userId = String(body.userId || "");
  if (!userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
  if (!target) {
    return NextResponse.json({ error: "Участник не найден" }, { status: 404 });
  }

  await resetHwid(db, userId);
  return NextResponse.json({ success: true });
}
