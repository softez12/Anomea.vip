import { NextRequest, NextResponse } from "next/server";
import { getSession, isOwner } from "@/lib/auth";
import { getPlan } from "@/lib/plans";

/**
 * POST — "buy" a subscription plan.
 *
 * Subscriptions are granted only by the owner (ShowYT) from the admin panel.
 * No payment gateway is connected, so members cannot grant themselves access.
 * When payments go live, the checkout will call the owner-only grant path.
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

  if (isOwner(session)) {
    return NextResponse.json(
      { error: "Владелец выдаёт подписки в админ-панели." },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      error:
        "Оплата пока не подключена. Подписку выдаёт владелец круга. Напишите в поддержку, и мы подключим доступ.",
    },
    { status: 402 }
  );
}
