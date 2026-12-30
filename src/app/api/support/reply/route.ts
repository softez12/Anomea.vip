import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { supportReplies, supportTickets } from "@/db/schema";
import { getUserRoles } from "@/lib/roles";
import { canManageTickets } from "@/lib/support";
import { evaluateAchievements } from "@/lib/achievements";

/** POST — reply to a ticket. Owner and beta testers only. Body: { ticketId, body } */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const ticketId = String(body.ticketId || "");
  const text = String(body.body || "").trim();
  if (!ticketId) return NextResponse.json({ error: "ticketId required" }, { status: 400 });
  if (!text) return NextResponse.json({ error: "Напишите ответ" }, { status: 400 });
  if (text.length > 2000) return NextResponse.json({ error: "Ответ слишком длинный" }, { status: 400 });

  try {
    await ensureSchema();
    const db = await getDb();
    const roles = await getUserRoles(db, session.userId);
    if (!canManageTickets(session, roles)) {
      return NextResponse.json({ error: "Доступно только владельцу и бета-тестерам" }, { status: 403 });
    }

    const [ticket] = await db
      .select({ id: supportTickets.id })
      .from(supportTickets)
      .where(eq(supportTickets.id, ticketId));
    if (!ticket) return NextResponse.json({ error: "Тикет не найден" }, { status: 404 });

    await db.insert(supportReplies).values({ ticketId, body: text, authorId: session.userId });
    await evaluateAchievements(db, session);
    // A fresh answer means the conversation continues — reopen the ticket.
    await db.update(supportTickets).set({ status: "open" }).where(eq(supportTickets.id, ticketId));
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    console.error("support reply failed:", err);
    return NextResponse.json({ error: "Не удалось отправить ответ" }, { status: 500 });
  }
}
