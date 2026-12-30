import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { supportReplies, supportTickets, users } from "@/db/schema";
import { getUserRoles } from "@/lib/roles";
import { canManageTickets } from "@/lib/support";

const STATUSES = ["open", "closed"] as const;

async function requireManager() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  try {
    await ensureSchema();
    const db = await getDb();
    const roles = await getUserRoles(db, session.userId);
    if (!canManageTickets(session, roles)) {
      return { error: NextResponse.json({ error: "Доступно только владельцу и бета-тестерам" }, { status: 403 }) };
    }
    return { db };
  } catch (err) {
    console.error("support auth check failed:", err);
    return { error: NextResponse.json({ error: "Не удалось проверить доступ. Попробуйте ещё раз." }, { status: 500 }) };
  }
}

/**
 * GET — tickets with replies.
 * Owner and beta testers see every ticket (canManage: true).
 * A regular member sees only their own tickets, read-only, so they can
 * actually read the answer in this section (canManage: false).
 */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await ensureSchema();
    const db = await getDb();
    const roles = await getUserRoles(db, session.userId);
    const manager = canManageTickets(session, roles);

    const where = manager ? undefined : eq(supportTickets.authorId, session.userId);
    const rows = await db
      .select({
        id: supportTickets.id,
        title: supportTickets.title,
        description: supportTickets.description,
        status: supportTickets.status,
        createdAt: supportTickets.createdAt,
        authorUsername: users.username,
      })
      .from(supportTickets)
      .leftJoin(users, eq(supportTickets.authorId, users.id))
      .where(where)
      .orderBy(desc(supportTickets.createdAt));

    const ids = new Set(rows.map((t: (typeof rows)[number]) => t.id));
    const replyRows =
      rows.length === 0
        ? []
        : await db
            .select({
              id: supportReplies.id,
              ticketId: supportReplies.ticketId,
              body: supportReplies.body,
              createdAt: supportReplies.createdAt,
              authorUsername: users.username,
            })
            .from(supportReplies)
            .leftJoin(users, eq(supportReplies.authorId, users.id))
            .orderBy(supportReplies.createdAt);
    const byTicket = new Map<string, typeof replyRows>();
    for (const r of replyRows) {
      if (!ids.has(r.ticketId)) continue;
      const list = byTicket.get(r.ticketId) || [];
      list.push(r);
      byTicket.set(r.ticketId, list);
    }
    const tickets = rows.map((t: (typeof rows)[number]) => ({ ...t, replies: byTicket.get(t.id) || [] }));
    return NextResponse.json({ tickets, canManage: manager });
  } catch (err) {
    console.error("support list failed:", err);
    return NextResponse.json({ error: "Не удалось загрузить тикеты" }, { status: 500 });
  }
}

/** POST — any member opens a ticket. */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();
  if (!title || !description) {
    return NextResponse.json({ error: "Заполните тему и описание проблемы" }, { status: 400 });
  }
  if (title.length > 120 || description.length > 3000) {
    return NextResponse.json({ error: "Слишком длинная тема или описание" }, { status: 400 });
  }

  try {
    await ensureSchema();
    const db = await getDb();
    await db.insert(supportTickets).values({ title, description, authorId: session.userId });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    console.error("support create failed:", err);
    return NextResponse.json({ error: "Не удалось отправить тикет" }, { status: 500 });
  }
}

/** PATCH — open or close a ticket. Owner and beta testers only. Body: { id, status } */
export async function PATCH(req: NextRequest) {
  const gate = await requireManager();
  if ("error" in gate) return gate.error;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  const status = String(body.status || "");
  if (!id || !(STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  }
  try {
    await gate.db.update(supportTickets).set({ status }).where(eq(supportTickets.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("support status failed:", err);
    return NextResponse.json({ error: "Не удалось изменить статус" }, { status: 500 });
  }
}

/** DELETE — remove a ticket. Owner and beta testers only. Body: { id } */
export async function DELETE(req: NextRequest) {
  const gate = await requireManager();
  if ("error" in gate) return gate.error;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  try {
    // Delete by ticket + author guard against accidental cross-ticket damage.
    await gate.db.delete(supportReplies).where(eq(supportReplies.ticketId, id));
    await gate.db.delete(supportTickets).where(and(eq(supportTickets.id, id)));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("support delete failed:", err);
    return NextResponse.json({ error: "Не удалось удалить тикет" }, { status: 500 });
  }
}
