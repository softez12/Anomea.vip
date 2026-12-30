import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getSession, isOwner } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { profileMessages, profiles, users } from "@/db/schema";
import { getPublicProfile } from "@/lib/profile";
import { getBadgesForUsers } from "@/lib/achievements";

/** GET — public profile by username (username match is case-insensitive). */
export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { username } = await params;

  try {
    await ensureSchema();
    const db = await getDb();
    const pub = await getPublicProfile(db, username);
    if (!pub) return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });

    const rows = await db
      .select({
        id: profileMessages.id,
        body: profileMessages.body,
        createdAt: profileMessages.createdAt,
        authorId: profileMessages.authorId,
        authorUsername: users.username,
        authorAvatar: profiles.avatarUrl,
        authorNickColor: profiles.nickColor,
      })
      .from(profileMessages)
      .leftJoin(users, eq(profileMessages.authorId, users.id))
      .leftJoin(profiles, eq(profileMessages.authorId, profiles.userId))
      .where(eq(profileMessages.wallUserId, pub.user.id))
      .orderBy(asc(profileMessages.createdAt));

    const authorIds = [...new Set(rows.map((r: (typeof rows)[number]) => r.authorId).filter(Boolean))] as string[];
    const badgeMap = await getBadgesForUsers(db, authorIds);
    const wall = rows.map((r: (typeof rows)[number]) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt,
      authorId: r.authorId,
      authorUsername: r.authorUsername,
      authorAvatar: r.authorAvatar,
      authorNickColor: r.authorNickColor || "",
      authorBadges: (r.authorId && badgeMap.get(r.authorId)) || [],
      canDelete: Boolean(r.authorId && (r.authorId === session.userId || pub.user.id === session.userId || isOwner(session))),
    }));
    return NextResponse.json({
      ...pub,
      isMe: pub.user.id === session.userId,
      wall,
    });
  } catch (err) {
    console.error("public profile failed:", err);
    return NextResponse.json({ error: "Не удалось загрузить профиль" }, { status: 500 });
  }
}
