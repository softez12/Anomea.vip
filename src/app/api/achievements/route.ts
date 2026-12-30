import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { badges, userBadges, users } from "@/db/schema";
import {
  BADGE_CATALOG,
  evaluateAchievements,
  getStats,
  progressText,
  type BadgeDef,
  type OwnedBadge,
} from "@/lib/achievements";

/** GET — full badge catalogue with my earned state and quest progress. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await ensureSchema();
    const db = await getDb();
    await evaluateAchievements(db, session);

    const defs = await db.select().from(badges).orderBy(badges.createdAt);
    const owned = await db.select().from(userBadges).where(eq(userBadges.userId, session.userId));
    const ownedMap = new Map<string, OwnedBadge>();
    for (const o of owned as (typeof owned)[number][]) {
      const def = defs.find((d: (typeof defs)[number]) => d.id === o.badgeId);
      if (def) {
        ownedMap.set(o.badgeId, {
          id: def.id,
          emoji: def.emoji,
          title: def.title,
          description: def.description,
          color: def.color,
          grantedAt: o.grantedAt as unknown as string,
        });
      }
    }

    const stats = await getStats(db, session);
    const catalogOrder = new Map(BADGE_CATALOG.map((b, i) => [b.id, i]));
    const ordered: BadgeDef[] = [
      ...defs
        .map((d: (typeof defs)[number]) => ({
          id: d.id,
          emoji: d.emoji,
          title: d.title,
          description: d.description,
          color: d.color,
          custom: d.custom,
        }))
        .sort((a: BadgeDef, b: BadgeDef) => (catalogOrder.get(a.id) ?? 999) - (catalogOrder.get(b.id) ?? 999)),
    ];

    const [user] = await db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, session.userId));

    return NextResponse.json({
      badges: ordered.map((b) => ({
        ...b,
        earned: ownedMap.has(b.id),
        grantedAt: ownedMap.get(b.id)?.grantedAt ?? null,
        progress: stats ? progressText(b.id, stats) : "",
      })),
      stats: stats
        ? {
            onlineSeconds: stats.onlineSeconds,
            onlineHours: Math.floor(stats.onlineSeconds / 3600),
            postsTotal: stats.postsTotal,
            cfgPosts: stats.cfgPosts,
            badgesEarned: ownedMap.size,
            badgesTotal: ordered.length,
            accountDays: stats.accountDays,
            streakDays: stats.streakDays,
            downloadsCount: stats.downloadsCount,
          }
        : null,
      createdAt: user?.createdAt ?? null,
    });
  } catch (err) {
    console.error("achievements failed:", err);
    return NextResponse.json({ error: "Не удалось загрузить задания" }, { status: 500 });
  }
}
