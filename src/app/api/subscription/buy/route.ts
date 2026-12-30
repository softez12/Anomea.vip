import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { getSession } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { addSubscriptionPeriod } from "@/lib/subscription";

/**
 * POST — "buy" a subscription plan.
 * Body: { planId: "month" | "quarter" | "year" }
 *
 * No payment gateway is connected yet, so the purchase is recorded
 * immediately. Swap this for a real checkout when payments go live.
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
  const created = await addSubscriptionPeriod(db, session.userId, plan.id, {
    price: plan.price,
    status: "active",
  });

  const daysLeft = Math.ceil((new Date(created.expiresAt).getTime() - Date.now()) / 86400000);
  return NextResponse.json({ success: true, subscription: created, daysLeft }, { status: 201 });
}
