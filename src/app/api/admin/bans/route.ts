import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { userBans, users } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";
import { eq } from "drizzle-orm";

/** POST — ban a member. Owner (ShowYT) only. Body: { userId, reason? } */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || "");
  const reason = String(body.reason || "").trim().slice(0, 200) || null;
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  await ensureSchema();
  const db = await getDb();
  const [target] = await db.select({ id: users.id, isAdmin: users.isAdmin }).from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ error: "Участник не найден" }, { status: 404 });
  if (target.isAdmin) return NextResponse.json({ error: "Владельца нельзя заблокировать" }, { status: 400 });

  const [existing] = await db.select().from(userBans).where(eq(userBans.userId, userId));
  if (!existing) {
    await db.insert(userBans).values({ userId, reason });
  }
  return NextResponse.json({ success: true });
}

/** DELETE — unban. Owner only. Body: { userId } */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || "");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  await ensureSchema();
  const db = await getDb();
  await db.delete(userBans).where(eq(userBans.userId, userId));
  return NextResponse.json({ success: true });
}
