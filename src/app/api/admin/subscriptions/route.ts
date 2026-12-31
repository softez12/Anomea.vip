import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { subscriptions, users } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { addSubscriptionPeriod, addSubscriptionDays, revokeActiveSubscriptions } from "@/lib/subscription";
import { evaluateAchievements } from "@/lib/achievements";
import { eq, desc } from "drizzle-orm";

async function requireAdmin() {
  const session = await getSession();
  if (!isOwner(session)) {
    return null;
  }
  return session;
}

/** GET — all subscription records (admin only). */
export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureSchema();
  const db = await getDb();

  const rows = await db
    .select({
      id: subscriptions.id,
      userId: subscriptions.userId,
      username: users.username,
      plan: subscriptions.plan,
      price: subscriptions.price,
      status: subscriptions.status,
      expiresAt: subscriptions.expiresAt,
      createdAt: subscriptions.createdAt,
    })
    .from(subscriptions)
    .leftJoin(users, eq(subscriptions.userId, users.id))
    .orderBy(desc(subscriptions.createdAt));

  const now = new Date();
  const enriched = rows.map((r: (typeof rows)[number]) => ({
    ...r,
    isActive: new Date(r.expiresAt) > now,
  }));

  return NextResponse.json({ subscriptions: enriched });
}

/** POST — grant a plan to a user for free (admin only). Body: { userId, planId } */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || "");
  const planId = String(body.planId || "");
  const hasDays = body.days !== undefined && body.days !== null && body.days !== "";
  const days = hasDays ? Math.floor(Number(body.days)) : 0;
  if (!userId || (!getPlan(planId) && !hasDays)) {
    return NextResponse.json({ error: "Укажите участника и тариф" }, { status: 400 });
  }
  if (hasDays && (!Number.isInteger(days) || days < 1 || days > 90)) {
    return NextResponse.json({ error: "Срок подписки: от 1 до 90 дней" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  const [target] = await db.select({ id: users.id, username: users.username, isAdmin: users.isAdmin }).from(users).where(eq(users.id, userId));
  if (!target) {
    return NextResponse.json({ error: "Участник не найден" }, { status: 404 });
  }

  const created = hasDays
    ? await addSubscriptionDays(db, userId, days, { price: 0, status: "granted" })
    : await addSubscriptionPeriod(db, userId, planId, { price: 0, status: "granted" });
  // Recipient earns the "Премиум" badge.
  await evaluateAchievements(db, { userId: target.id, username: target.username, isAdmin: target.isAdmin });
  return NextResponse.json({ success: true, subscription: created }, { status: 201 });
}

/** PATCH — end a user's active subscription now (admin only). Body: { userId } */
export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || "");
  if (!userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  await revokeActiveSubscriptions(db, userId);
  return NextResponse.json({ success: true });
}
