import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { profiles } from "@/db/schema";
import { evaluateAchievements } from "@/lib/achievements";

/**
 * POST { seconds } — the cabinet reports focused online time (~60s ticks).
 * Also maintains the daily-visit streak (UTC days) for streak quests.
 * Capped at 120s per call so a single request can't fake hours; the client
 * only counts time while the tab is visible.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const seconds = Math.min(120, Math.max(1, Math.floor(Number(body.seconds) || 0)));
  if (!seconds) return NextResponse.json({ error: "seconds required" }, { status: 400 });

  try {
    await ensureSchema();
    const db = await getDb();
    const [cur] = await db
      .select({ streakDays: profiles.streakDays, lastVisitDate: profiles.lastVisitDate })
      .from(profiles)
      .where(sql`${profiles.userId} = ${session.userId}`);
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    let streak = 1;
    if (cur?.lastVisitDate === today) streak = cur.streakDays || 1;
    else if (cur?.lastVisitDate === yesterday) streak = (cur.streakDays || 0) + 1;
    await db
      .insert(profiles)
      .values({ userId: session.userId, onlineSeconds: seconds, streakDays: streak, lastVisitDate: today, lastSeen: new Date(), updatedAt: new Date() })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: {
          onlineSeconds: sql`${profiles.onlineSeconds} + ${seconds}`,
          streakDays: streak,
          lastVisitDate: today,
          lastSeen: new Date(),
          updatedAt: new Date(),
        },
      });
    await evaluateAchievements(db, session);
    const [row] = await db
      .select({ onlineSeconds: profiles.onlineSeconds })
      .from(profiles)
      .where(sql`${profiles.userId} = ${session.userId}`);
    return NextResponse.json({ onlineSeconds: row?.onlineSeconds ?? seconds });
  } catch (err) {
    console.error("heartbeat failed:", err);
    return NextResponse.json({ error: "Не удалось сохранить время онлайн" }, { status: 500 });
  }
}
