import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { subscriptions, type Subscription } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { eq, desc } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

/**
 * POST — "buy" a subscription plan.
 * Body: { planId: "month" | "quarter" | "year" }
 *
 * No payment gateway is connected yet, so the purchase is recorded
 * immediately and the expiry is extended (from the current expiry
 * if the subscription is still active, otherwise from now).
 * Swap this handler for a real checkout (Stripe / YooKassa / …)
 * when payments go live — the rest of the app already reads
 * the subscriptions table.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const plan = getPlan(String(body.planId || ""));
  if (!plan) {
    return NextResponse.json({ error: "Неизвестный тариф" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();

  // If the user still has an active subscription, extend it;
  // otherwise start from now.
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, session.userId))
    .orderBy(desc(subscriptions.createdAt));

  const now = new Date();
  const active = rows.find((r: Subscription) => new Date(r.expiresAt) > now);
  const base = active ? new Date(active.expiresAt) : now;
  const expiresAt = new Date(base.getTime() + plan.months * 30 * 24 * 60 * 60 * 1000);

  const [created] = await db
    .insert(subscriptions)
    .values({
      id: uuidv4(),
      userId: session.userId,
      plan: plan.id,
      price: plan.price,
      status: "active",
      expiresAt,
    })
    .returning();

  const daysLeft = Math.ceil((expiresAt.getTime() - now.getTime()) / 86400000);

  return NextResponse.json(
    { success: true, subscription: created, daysLeft },
    { status: 201 }
  );
}
