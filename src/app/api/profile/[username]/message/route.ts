import { NextRequest, NextResponse } from "next/server";
import { and, eq, ilike } from "drizzle-orm";
import { getSession, isOwner } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { profileMessages, profiles, users } from "@/db/schema";
import { evaluateAchievements } from "@/lib/achievements";

/** POST — write a message on someone's profile wall. Body: { body } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { username } = await params;
  const body = await req.json().catch(() => ({}));
  const text = String(body.body || "").trim();
  if (!text) return NextResponse.json({ error: "Напишите сообщение" }, { status: 400 });
  if (text.length > 500) return NextResponse.json({ error: "Сообщение слишком длинное" }, { status: 400 });

  try {
    await ensureSchema();
    const db = await getDb();
    const [target] = await db
      .select({ id: users.id, username: users.username, isAdmin: users.isAdmin })
      .from(users)
      .where(ilike(users.username, username));
    if (!target) return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
    if (target.id === session.userId) {
      return NextResponse.json({ error: "Нельзя писать самому себе" }, { status: 400 });
    }
    const [targetProfile] = await db
      .select({ wallOpen: profiles.wallOpen })
      .from(profiles)
      .where(eq(profiles.userId, target.id));
    if (targetProfile && targetProfile.wallOpen === false) {
      return NextResponse.json({ error: "Пользователь закрыл стену для сообщений" }, { status: 403 });
    }

    const [created] = await db
      .insert(profileMessages)
      .values({ wallUserId: target.id, authorId: session.userId, body: text })
      .returning();

    // The wall owner may earn the "Любимчик" badge.
    await evaluateAchievements(db, { userId: target.id, username: target.username, isAdmin: target.isAdmin });
    return NextResponse.json({ message: created }, { status: 201 });
  } catch (err) {
    console.error("profile message failed:", err);
    return NextResponse.json({ error: "Не удалось отправить сообщение" }, { status: 500 });
  }
}

/** DELETE — remove a wall message. Author, wall owner or the owner only. Body: { id } */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { username } = await params;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  try {
    await ensureSchema();
    const db = await getDb();
    const [target] = await db.select({ id: users.id }).from(users).where(ilike(users.username, username));
    if (!target) return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });

    const [msg] = await db
      .select({ id: profileMessages.id, authorId: profileMessages.authorId })
      .from(profileMessages)
      .where(and(eq(profileMessages.id, id), eq(profileMessages.wallUserId, target.id)));
    if (!msg) return NextResponse.json({ error: "Сообщение не найдено" }, { status: 404 });

    const allowed = msg.authorId === session.userId || target.id === session.userId || isOwner(session);
    if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    await db.delete(profileMessages).where(eq(profileMessages.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("profile message delete failed:", err);
    return NextResponse.json({ error: "Не удалось удалить сообщение" }, { status: 500 });
  }
}
