import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { eq, ilike } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import { users, userRoles, userBans, hwidBindings } from "@/db/schema";
import { getSession, isOwner, signToken, OWNER_USERNAME } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureSchema();

  const db = await getDb();
  const allUsers = await db
    .select({
      id: users.id,
      uid: users.uid,
      username: users.username,
      email: users.email,
      usernameChanges: users.usernameChanges,
      isAdmin: users.isAdmin,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(users.createdAt);

  const roleRows = await db.select().from(userRoles);
  const rolesByUser = new Map<string, string[]>();
  for (const r of roleRows as { userId: string; role: string }[]) {
    rolesByUser.set(r.userId, [...(rolesByUser.get(r.userId) || []), r.role]);
  }

  const banRows = await db.select().from(userBans);
  const banned = new Set<string>(banRows.map((b: { userId: string }) => b.userId));

  const hwidRows = await db.select().from(hwidBindings);
  const hwidByUser = new Map<string, string>();
  for (const h of hwidRows as { userId: string; hwid: string }[]) {
    hwidByUser.set(h.userId, h.hwid);
  }

  return NextResponse.json({
    users: allUsers.map((u: (typeof allUsers)[number]) => ({
      ...u,
      roles: rolesByUser.get(u.id) || [],
      banned: banned.has(u.id),
      hwid: hwidByUser.get(u.id) ?? null,
    })),
  });
}

/** PATCH — owner edits a user: username, email, or sets a new password. */
export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const userId = typeof body.userId === "string" ? body.userId : "";
  if (!userId) return NextResponse.json({ error: "Не указан пользователь" }, { status: 400 });

  await ensureSchema();
  const db = await getDb();
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });

  const update: Partial<typeof users.$inferInsert> = {};

  if (typeof body.username === "string") {
    const name = body.username.trim();
    if (name.length < 3 || name.length > 24 || /\s/.test(name)) {
      return NextResponse.json({ error: "Имя: 3–24 символа без пробелов" }, { status: 400 });
    }
    const reserved = OWNER_USERNAME.trim().toLowerCase();
    if (name.toLowerCase() === reserved && target.username.trim().toLowerCase() !== reserved) {
      return NextResponse.json({ error: "Это имя владельца" }, { status: 400 });
    }
    const [taken] = await db.select({ id: users.id }).from(users).where(ilike(users.username, name));
    if (taken && taken.id !== userId) return NextResponse.json({ error: "Имя уже занято" }, { status: 409 });
    update.username = name;
  }

  if (typeof body.email === "string") {
    const email = body.email.trim().slice(0, 160);
    if (email && !email.includes("@")) return NextResponse.json({ error: "Некорректная почта" }, { status: 400 });
    update.email = email;
  }

  if (typeof body.password === "string" && body.password.length > 0) {
    if (body.password.length < 6) return NextResponse.json({ error: "Пароль короче 6 символов" }, { status: 400 });
    update.password = await bcrypt.hash(body.password, 12);
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "Нет данных для сохранения" }, { status: 400 });
  }

  await db.update(users).set(update).where(eq(users.id, userId));

  if (userId === session.userId && update.username) {
    const token = await signToken({ userId: session.userId, username: update.username, isAdmin: session.isAdmin });
    const store = await cookies();
    store.set("anomea_token", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
  }

  return NextResponse.json({ success: true });
}
