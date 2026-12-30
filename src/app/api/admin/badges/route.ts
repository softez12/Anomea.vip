import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";
import { getSession, isOwner } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { badges, userBadges, users } from "@/db/schema";
import { evaluateAchievements, grantBadge, revokeBadge } from "@/lib/achievements";
import { isHexColor } from "@/lib/profile";

/**
 * Owner-only badge administration.
 * GET  — every badge definition + every user's earned badge ids.
 * POST { action: "create", emoji, title, description?, color? } — new custom badge.
 * POST { action: "grant", userId, badgeId } — hand a badge to a user.
 * DELETE { userId, badgeId } — revoke.
 */

async function ownerGate() {
  const session = await getSession();
  if (!isOwner(session)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  await ensureSchema();
  return { session: session!, db: await getDb() };
}

export async function GET() {
  const gate = await ownerGate();
  if ("error" in gate) return gate.error;
  const { db } = gate;
  const [defs, allUsers, grants] = await Promise.all([
    db.select().from(badges).orderBy(badges.createdAt),
    db.select({ id: users.id, username: users.username }).from(users).orderBy(users.username),
    db.select().from(userBadges),
  ]);
  const byUser = new Map<string, string[]>();
  for (const g of grants as (typeof grants)[number][]) {
    byUser.set(g.userId, [...(byUser.get(g.userId) || []), g.badgeId]);
  }
  return NextResponse.json({
    badges: defs,
    users: allUsers.map((u: (typeof allUsers)[number]) => ({
      id: u.id,
      username: u.username,
      badgeIds: byUser.get(u.id) || [],
    })),
  });
}

export async function POST(req: NextRequest) {
  const gate = await ownerGate();
  if ("error" in gate) return gate.error;
  const { session, db } = gate;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");

  try {
    if (action === "create") {
      const emoji = String(body.emoji || "").trim().slice(0, 8);
      const title = String(body.title || "").trim().slice(0, 40);
      const description = String(body.description || "").trim().slice(0, 160);
      const color = isHexColor(body.color) ? body.color : "#a086ff";
      if (!emoji || !title) {
        return NextResponse.json({ error: "Нужны эмодзи и название значка" }, { status: 400 });
      }
      const def = {
        id: `custom-${uuidv4().slice(0, 8)}`,
        emoji,
        title,
        description,
        color,
        custom: true,
      };
      await db.insert(badges).values(def);
      return NextResponse.json({ badge: def }, { status: 201 });
    }

    if (action === "grant") {
      const userId = String(body.userId || "");
      const badgeId = String(body.badgeId || "");
      if (!userId || !badgeId) return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ error: "Участник не найден" }, { status: 404 });
      const granted = await grantBadge(db, userId, badgeId, session.userId);
      if (!granted) {
        const [exists] = await db.select().from(badges).where(eq(badges.id, badgeId));
        if (!exists) return NextResponse.json({ error: "Значок не найден" }, { status: 404 });
      }
      // Manual grants can complete the "Коллекционер" quest.
      await evaluateAchievements(db, { userId: target.id, username: target.username, isAdmin: target.isAdmin });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Неизвестное действие" }, { status: 400 });
  } catch (err) {
    console.error("admin badges post failed:", err);
    return NextResponse.json({ error: "Не удалось выполнить действие" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const gate = await ownerGate();
  if ("error" in gate) return gate.error;
  const { db } = gate;
  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || "");
  const badgeId = String(body.badgeId || "");
  if (!userId || !badgeId) return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  try {
    await revokeBadge(db, userId, badgeId);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("admin badges delete failed:", err);
    return NextResponse.json({ error: "Не удалось отнять значок" }, { status: 500 });
  }
}

