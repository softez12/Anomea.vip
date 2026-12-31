import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq, gt } from "drizzle-orm";
import { getSession, isOwner } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { chatMessages, profiles, users } from "@/db/schema";
import { getBadgesForUsers } from "@/lib/achievements";

/**
 * Forum chat. Clients poll: first load gets the latest N messages,
 * then ?since=<ISO of last seen> returns only newer ones.
 * Poll sparingly (the panel uses ~7s and pauses on hidden tabs) so the
 * free-tier invocation budget lasts.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const since = req.nextUrl.searchParams.get("since");
  const limit = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 60));

  try {
    await ensureSchema();
    const db = await getDb();
    const base = db
      .select({
        id: chatMessages.id,
        body: chatMessages.body,
        createdAt: chatMessages.createdAt,
        authorId: chatMessages.authorId,
        authorUsername: users.username,
        authorAvatar: profiles.avatarUrl,
        authorAvatarFrame: profiles.avatarFrame,
        authorNickGlow: profiles.nickGlow,
        authorNickStyle: profiles.nickStyle,
        authorAvatarShape: profiles.avatarShape,
        authorShowOnline: profiles.showOnline,
        authorLastSeen: profiles.lastSeen,
        authorStatus: profiles.statusText,
        authorNickColor: profiles.nickColor,
      })
      .from(chatMessages)
      .leftJoin(users, eq(chatMessages.authorId, users.id))
      .leftJoin(profiles, eq(chatMessages.authorId, profiles.userId));

    let rows: Awaited<typeof base>;
    if (since) {
      const sinceDate = new Date(since);
      if (Number.isNaN(sinceDate.getTime())) {
        return NextResponse.json({ error: "Некорректный курсор" }, { status: 400 });
      }
      rows = await base.where(gt(chatMessages.createdAt, sinceDate)).orderBy(asc(chatMessages.createdAt)).limit(limit);
    } else {
      const latest = await base.orderBy(desc(chatMessages.createdAt)).limit(limit);
      rows = [...latest].reverse();
    }

    const authorIds = [...new Set(rows.map((r: (typeof rows)[number]) => r.authorId).filter(Boolean))] as string[];
    const badgeMap = await getBadgesForUsers(db, authorIds);
    const messages = rows.map((r: (typeof rows)[number]) => ({
      ...r,
      authorNickColor: r.authorNickColor || "",
      authorBadges: (r.authorId && badgeMap.get(r.authorId)) || [],
      canDelete: Boolean(r.authorId && (r.authorId === session.userId || isOwner(session))),
    }));
    return NextResponse.json({ messages });
  } catch (err) {
    console.error("chat list failed:", err);
    return NextResponse.json({ error: "Не удалось загрузить чат" }, { status: 500 });
  }
}

/** POST — send a message. Body: { body } */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const text = String(body.body || "").trim();
  if (!text) return NextResponse.json({ error: "Напишите сообщение" }, { status: 400 });
  if (text.length > 500) return NextResponse.json({ error: "Сообщение слишком длинное" }, { status: 400 });

  try {
    await ensureSchema();
    const db = await getDb();
    const [created] = await db
      .insert(chatMessages)
      .values({ authorId: session.userId, body: text })
      .returning({ id: chatMessages.id });
    const [row] = await db
      .select({
        id: chatMessages.id,
        body: chatMessages.body,
        createdAt: chatMessages.createdAt,
        authorId: chatMessages.authorId,
        authorUsername: users.username,
        authorAvatar: profiles.avatarUrl,
        authorAvatarFrame: profiles.avatarFrame,
        authorNickGlow: profiles.nickGlow,
        authorNickStyle: profiles.nickStyle,
        authorAvatarShape: profiles.avatarShape,
        authorShowOnline: profiles.showOnline,
        authorLastSeen: profiles.lastSeen,
        authorStatus: profiles.statusText,
        authorNickColor: profiles.nickColor,
      })
      .from(chatMessages)
      .leftJoin(users, eq(chatMessages.authorId, users.id))
      .leftJoin(profiles, eq(chatMessages.authorId, profiles.userId))
      .where(eq(chatMessages.id, created.id));
    if (!row) return NextResponse.json({ message: { ...created, body: text } }, { status: 201 });
    const badgeMap = await getBadgesForUsers(db, [session.userId]);
    return NextResponse.json({
      message: {
        ...row,
        authorNickColor: row.authorNickColor || "",
        authorBadges: badgeMap.get(session.userId) || [],
        canDelete: true,
      },
    }, { status: 201 });
  } catch (err) {
    console.error("chat send failed:", err);
    return NextResponse.json({ error: "Не удалось отправить сообщение" }, { status: 500 });
  }
}

/** DELETE — author or owner only. Body: { id } */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  try {
    await ensureSchema();
    const db = await getDb();
    const [msg] = await db
      .select({ id: chatMessages.id, authorId: chatMessages.authorId })
      .from(chatMessages)
      .where(eq(chatMessages.id, id));
    if (!msg) return NextResponse.json({ error: "Сообщение не найдено" }, { status: 404 });
    if (msg.authorId !== session.userId && !isOwner(session)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await db.delete(chatMessages).where(eq(chatMessages.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("chat delete failed:", err);
    return NextResponse.json({ error: "Не удалось удалить сообщение" }, { status: 500 });
  }
}
