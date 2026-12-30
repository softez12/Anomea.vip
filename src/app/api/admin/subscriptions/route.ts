import { NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { subscriptions, users, type Subscription } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";

/** GET — all subscription purchases (admin only, ShowYT). */
export async function GET() {
  const session = await getSession();
  if (!session || !session.isAdmin) {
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
  const enriched = rows.map((r: Subscription) => ({
    ...r,
    isActive: new Date(r.expiresAt) > now,
  }));

  return NextResponse.json({ subscriptions: enriched });
}
