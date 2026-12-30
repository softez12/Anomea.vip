import { and, desc, eq, gt } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import type { AppDb } from "@/db";
import { subscriptions, type Subscription } from "@/db/schema";
import { getPlan } from "@/lib/plans";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Latest subscription row whose expiry is still in the future, or null. */
export async function getActiveSubscription(
  db: AppDb,
  userId: string
): Promise<Subscription | null> {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), gt(subscriptions.expiresAt, new Date())))
    .orderBy(desc(subscriptions.expiresAt));
  return rows[0] ?? null;
}

/**
 * Adds a plan period to a user. If the user already has an active
 * subscription, the new period starts from its expiry date.
 * `status` is "active" for purchases and "granted" for admin-issued plans.
 */
export async function addSubscriptionPeriod(
  db: AppDb,
  userId: string,
  planId: string,
  opts: { price: number; status: "active" | "granted" }
): Promise<Subscription> {
  const plan = getPlan(planId);
  if (!plan) throw new Error(`Unknown plan: ${planId}`);

  const now = new Date();
  const active = await getActiveSubscription(db, userId);
  const base = active ? new Date(active.expiresAt) : now;
  const expiresAt = new Date(base.getTime() + plan.months * 30 * DAY_MS);

  const [created] = await db
    .insert(subscriptions)
    .values({
      id: uuidv4(),
      userId,
      plan: plan.id,
      price: opts.price,
      status: opts.status,
      expiresAt,
    })
    .returning();
  return created;
}

/** Ends every active subscription of a user right now. */
export async function revokeActiveSubscriptions(db: AppDb, userId: string): Promise<void> {
  const now = new Date();
  await db
    .update(subscriptions)
    .set({ expiresAt: now })
    .where(and(eq(subscriptions.userId, userId), gt(subscriptions.expiresAt, now)));
}
