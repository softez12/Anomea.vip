import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { userRoles, users } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";
import { and, eq } from "drizzle-orm";
import { isAssignableRole } from "@/lib/roles";

/** POST — give a role to a user. Owner (ShowYT) only. Body: { userId, role } */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || "");
  const role = String(body.role || "");
  if (!userId || !isAssignableRole(role)) {
    return NextResponse.json({ error: "Неизвестная роль" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  const [target] = await db.select({ id: users.id, isAdmin: users.isAdmin }).from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ error: "Участник не найден" }, { status: 404 });
  if (target.isAdmin) return NextResponse.json({ error: "Владельцу роли не нужны" }, { status: 400 });

  const [existing] = await db
    .select()
    .from(userRoles)
    .where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)));
  if (!existing) {
    await db.insert(userRoles).values({ userId, role });
  }
  return NextResponse.json({ success: true });
}

/** DELETE — remove a role from a user. Owner only. Body: { userId, role } */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || "");
  const role = String(body.role || "");
  if (!userId || !isAssignableRole(role)) {
    return NextResponse.json({ error: "Неизвестная роль" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  await db.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)));
  return NextResponse.json({ success: true });
}
