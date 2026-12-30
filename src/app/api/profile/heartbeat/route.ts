import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { profiles } from "@/db/schema";
import { evaluateAchievements } from "@/lib/achievements";

/**
 * POST { seconds } — the cabinet reports focused online time (~60s ticks).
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
    await db
      .insert(profiles)
      .values({ userId: session.userId, onlineSeconds: seconds, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { onlineSeconds: sql`${profiles.onlineSeconds} + ${seconds}`, updatedAt: new Date() },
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
