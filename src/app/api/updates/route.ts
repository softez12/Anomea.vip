import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { updateLogs, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

const ALLOWED_TAGS = ["Новое", "Улучшение", "Исправление", "Важное"];

/** GET — update log for any logged-in member (newest first). */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const db = await getDb();

  const logs = await db
    .select({
      id: updateLogs.id,
      title: updateLogs.title,
      description: updateLogs.description,
      version: updateLogs.version,
      tag: updateLogs.tag,
      createdAt: updateLogs.createdAt,
      authorUsername: users.username,
    })
    .from(updateLogs)
    .leftJoin(users, eq(updateLogs.createdBy, users.id))
    .orderBy(desc(updateLogs.createdAt));

  return NextResponse.json({ updates: logs });
}

/** POST — add an entry. Only the admin (ShowYT) may do this. */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !session.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();
  const version = String(body.version || "").trim() || null;
  const tag = ALLOWED_TAGS.includes(body.tag) ? body.tag : "Новое";

  if (!title || !description) {
    return NextResponse.json(
      { error: "Заполните заголовок и описание" },
      { status: 400 }
    );
  }
  if (title.length > 120) {
    return NextResponse.json(
      { error: "Заголовок слишком длинный (макс. 120 символов)" },
      { status: 400 }
    );
  }
  if (description.length > 2000) {
    return NextResponse.json(
      { error: "Описание слишком длинное (макс. 2000 символов)" },
      { status: 400 }
    );
  }

  await ensureSchema();
  const db = await getDb();

  const [created] = await db
    .insert(updateLogs)
    .values({
      id: uuidv4(),
      title,
      description,
      version,
      tag,
      createdBy: session.userId,
    })
    .returning();

  return NextResponse.json({ update: created }, { status: 201 });
}

/** DELETE — remove an entry. Only the admin (ShowYT) may do this. */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session || !session.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await req.json().catch(() => ({}));
  if (!id) {
    return NextResponse.json({ error: "ID required" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  await db.delete(updateLogs).where(eq(updateLogs.id, id));
  return NextResponse.json({ success: true });
}
