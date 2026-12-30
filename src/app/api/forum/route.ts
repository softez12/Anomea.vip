import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { forumPosts, users } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { FORUM_KINDS, canPost, getUserRoles, type ForumKind } from "@/lib/roles";
import { evaluateAchievements } from "@/lib/achievements";

function isForumKind(v: string): v is ForumKind {
  return (FORUM_KINDS as readonly string[]).includes(v);
}

/**
 * A config link must point to an external file-sharing service.
 * Files are never uploaded here: only http(s) URLs are accepted.
 */
function validateExternalLink(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  return url.toString();
}

/** GET ?kind=kfg|media|news — posts of one section, newest first. */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const kind = req.nextUrl.searchParams.get("kind") || "kfg";
  if (!isForumKind(kind)) return NextResponse.json({ error: "Неизвестный раздел" }, { status: 400 });

  await ensureSchema();
  const db = await getDb();
  const rows = await db
    .select({
      id: forumPosts.id,
      kind: forumPosts.kind,
      title: forumPosts.title,
      description: forumPosts.description,
      link: forumPosts.link,
      authorId: forumPosts.authorId,
      createdAt: forumPosts.createdAt,
      authorUsername: users.username,
    })
    .from(forumPosts)
    .leftJoin(users, eq(forumPosts.authorId, users.id))
    .where(eq(forumPosts.kind, kind))
    .orderBy(desc(forumPosts.createdAt));

  const extra = await getUserRoles(db, session.userId);
  const posts = rows.map((r: (typeof rows)[number]) => ({
    ...r,
    canDelete: isOwner(session) || r.authorId === session.userId,
  }));

  return NextResponse.json({
    posts,
    canPost: canPost(kind, session, extra),
  });
}

/** POST — add a post. Permissions depend on the section (see lib/roles). */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const kind = String(body.kind || "");
  if (!isForumKind(kind)) return NextResponse.json({ error: "Неизвестный раздел" }, { status: 400 });

  await ensureSchema();
  const db = await getDb();
  const extra = await getUserRoles(db, session.userId);

  if (!canPost(kind, session, extra)) {
    const msg =
      kind === "news"
        ? "Публиковать новости может только владелец"
        : "Нет роли для публикации в этом разделе";
    return NextResponse.json({ error: msg }, { status: 403 });
  }

  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();
  if (!title || !description) {
    return NextResponse.json({ error: "Заполните название и описание" }, { status: 400 });
  }
  if (title.length > 120 || description.length > 3000) {
    return NextResponse.json({ error: "Слишком длинное название или описание" }, { status: 400 });
  }

  let link: string | null = null;
  if (kind === "kfg") {
    link = validateExternalLink(String(body.link || ""));
    if (!link) {
      return NextResponse.json(
        { error: "Укажите ссылку (https://) на файл в файловом обменнике" },
        { status: 400 }
      );
    }
    if (link.length > 500) {
      return NextResponse.json({ error: "Ссылка слишком длинная" }, { status: 400 });
    }
  }

  const [created] = await db
    .insert(forumPosts)
    .values({ id: uuidv4(), kind, title, description, link, authorId: session.userId })
    .returning();

  await evaluateAchievements(db, session);
  return NextResponse.json({ post: created }, { status: 201 });
}

/** DELETE — the author or the owner can remove a post. */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await req.json().catch(() => ({}));
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  await ensureSchema();
  const db = await getDb();
  const [post] = await db.select().from(forumPosts).where(eq(forumPosts.id, id));
  if (!post) return NextResponse.json({ error: "Не найдено" }, { status: 404 });

  if (!isOwner(session) && post.authorId !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.delete(forumPosts).where(eq(forumPosts.id, id));
  return NextResponse.json({ success: true });
}
