import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { subscriptions, type Subscription } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { HWID_MISMATCH_MESSAGE, verifyHwidHeader } from "@/lib/hwid";
import { eq, desc } from "drizzle-orm";

/** GET — current subscription of the logged-in user. */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const db = await getDb();

  const hwidHeader = (await headers()).get("x-hwid");
  if (hwidHeader) {
    const check = await verifyHwidHeader(db, session.userId, hwidHeader);
    if (check.status === "mismatch") {
      return NextResponse.json(
        { error: HWID_MISMATCH_MESSAGE, code: "HWID_MISMATCH" },
        { status: 403 }
      );
    }
    if (check.status === "invalid") {
      return NextResponse.json({ error: "Некорректный HWID", code: "HWID_INVALID" }, { status: 400 });
    }
  }

  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, session.userId))
    .orderBy(desc(subscriptions.createdAt));

  const now = new Date();
  const active = rows.find((r: Subscription) => new Date(r.expiresAt) > now) || null;

  const daysLeft = active
    ? Math.max(0, Math.ceil((new Date(active.expiresAt).getTime() - now.getTime()) / 86400000))
    : 0;

  return NextResponse.json({
    subscription: active,
    history: rows,
    hasActive: Boolean(active),
    daysLeft,
  });
}
