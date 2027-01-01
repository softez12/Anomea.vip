import { and, count, eq, ne, sql } from "drizzle-orm";
import type { AppDb } from "@/db";
import { badges, forumPosts, profileMessages, profiles, supportReplies, subscriptions, userBadges, userRoles, users } from "@/db/schema";

/**
 * Badge catalogue + automatic quest evaluation.
 *
 * Quest badges are seeded into the `badges` table idempotently; the owner
 * can additionally create custom emoji badges and grant/revoke any badge
 * from the admin panel. `evaluateAchievements` is called after every action
 * that might unlock something (post, heartbeat, profile save, subscription
 * grant, support reply, wall message) and never throws to callers.
 */

export interface BadgeDef {
  id: string;
  emoji: string;
  title: string;
  description: string;
  color: string;
  custom?: boolean;
}

export const BADGE_CATALOG: BadgeDef[] = [
  { id: "first-post", emoji: "🌱", title: "Первый шаг", description: "Написать первый пост на форуме", color: "#22c55e" },
  { id: "pioneer", emoji: "🧭", title: "Познаватель", description: "Опубликовать свой первый КФГ", color: "#f59e0b" },
  { id: "pretty", emoji: "✨", title: "Красивый", description: "Заполнить описание профиля", color: "#fb7185" },
  { id: "gold", emoji: "👑", title: "Голд", description: "Поставить аватар, баннер, заполненное описание и ссылку на соцсети", color: "#eab308" },
  { id: "premium", emoji: "💎", title: "Премиум", description: "Получить подписку круга", color: "#a78bfa" },
  { id: "favorite", emoji: "💌", title: "Любимчик", description: "Получить сообщение на своей странице профиля", color: "#ec4899" },
  { id: "persistent", emoji: "🔥", title: "Неугомонный", description: "Провести на сайте 100 часов", color: "#fb923c" },
  { id: "timer", emoji: "⏱️", title: "Времятель", description: "Провести на сайте 350 часов", color: "#38bdf8" },
  { id: "author", emoji: "✍️", title: "Автор", description: "Опубликовать 10 постов на форуме", color: "#f97316" },
  { id: "kfg-master", emoji: "🎯", title: "Мастер КФГ", description: "Опубликовать 25 КФГ", color: "#ef4444" },
  { id: "media-star", emoji: "🎬", title: "Звезда медиа", description: "Опубликовать 3 поста в разделе «Медиа»", color: "#c084fc" },
  { id: "helper", emoji: "🆘", title: "Помощник", description: "Ответить в 5 тикетах поддержки", color: "#06b6d4" },
  { id: "veteran", emoji: "🛡️", title: "Ветеран", description: "Быть участником круга целый год", color: "#14b8a6" },
  { id: "collector", emoji: "🏅", title: "Коллекционер", description: "Собрать 10 значков", color: "#6366f1" },
  { id: "artist", emoji: "🎨", title: "Художник", description: "Поставить аватар и баннер профиля", color: "#f472b6" },
  { id: "meteorologist", emoji: "🌦️", title: "Метеоролог", description: "Включить снег или дождь в настройках сайта", color: "#7dd3fc" },
  { id: "pet-friend", emoji: "🐸", title: "Друг лягушки", description: "Включить пета, который ходит за курсором", color: "#4ade80" },
  { id: "recolor", emoji: "🌈", title: "Стиляга", description: "Сменить цвет сайта с фиолетового на другой", color: "#e879f9" },
  { id: "download-first", emoji: "📥", title: "Первая загрузка", description: "Скачать материалы круга", color: "#60a5fa" },
  { id: "archivist", emoji: "🗄️", title: "Архивариус", description: "Скачать материалы 25 раз", color: "#94a3b8" },
  { id: "streak-7", emoji: "📅", title: "Неделя в круге", description: "Заходить на сайт 7 дней подряд", color: "#facc15" },
  { id: "streak-30", emoji: "🗓️", title: "Железный", description: "Заходить на сайт 30 дней подряд", color: "#cbd5e1" },
  { id: "beta-tester", emoji: "🧪", title: "Тестировщик", description: "Стать бета-тестером круга", color: "#2dd4bf" },
  { id: "mailman", emoji: "✉️", title: "Почтальон", description: "Написать 10 сообщений на стенах профилей", color: "#fda4af" },
  { id: "legend", emoji: "🏆", title: "Легенда", description: "Собрать все остальные значки заданий", color: "#fbbf24" },
];

export interface AchievementStats {
  onlineSeconds: number;
  postsTotal: number;
  cfgPosts: number;
  mediaPosts: number;
  supportReplies: number;
  accountDays: number;
  hasSubscription: boolean;
  wallReceived: number;
  bio: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  socialLink: string;
  tgLink: string;
  youtubeLink: string;
  discordLink: string;
  vkLink: string;
  badgesCount: number;
  downloadsCount: number;
  streakDays: number;
  weather: string;
  petEnabled: boolean;
  theme: string;
  isBeta: boolean;
  wallSent: number;
}

export interface BadgeOwner {
  userId: string;
  username: string;
  isAdmin: boolean;
}

/** Upsert the quest catalogue into the badges table (idempotent). */
export async function seedBadgeCatalog(db: AppDb): Promise<void> {
  // One bulk upsert instead of 25 sequential queries: this runs on every cold start.
  await db
    .insert(badges)
    .values(
      BADGE_CATALOG.map((b) => ({
        id: b.id,
        emoji: b.emoji,
        title: b.title,
        description: b.description,
        color: b.color,
        custom: false,
      }))
    )
    .onConflictDoUpdate({
      target: badges.id,
      set: {
        emoji: sql`excluded.emoji`,
        title: sql`excluded.title`,
        description: sql`excluded.description`,
        color: sql`excluded.color`,
      },
    });
}

export async function getStats(db: AppDb, owner: BadgeOwner): Promise<AchievementStats | null> {
  const [user] = await db.select().from(users).where(eq(users.id, owner.userId));
  if (!user) return null;
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, owner.userId));

  const [postsRow] = await db.select({ n: count() }).from(forumPosts).where(eq(forumPosts.authorId, owner.userId));
  const [cfgRow] = await db
    .select({ n: count() })
    .from(forumPosts)
    .where(and(eq(forumPosts.authorId, owner.userId), eq(forumPosts.kind, "kfg")));
  const [mediaRow] = await db
    .select({ n: count() })
    .from(forumPosts)
    .where(and(eq(forumPosts.authorId, owner.userId), eq(forumPosts.kind, "media")));
  const [repliesRow] = await db
    .select({ n: count() })
    .from(supportReplies)
    .where(eq(supportReplies.authorId, owner.userId));
  const [subsRow] = await db
    .select({ n: count() })
    .from(subscriptions)
    .where(eq(subscriptions.userId, owner.userId));
  const [wallRow] = await db
    .select({ n: count() })
    .from(profileMessages)
    .where(and(eq(profileMessages.wallUserId, owner.userId), ne(profileMessages.authorId, owner.userId)));
  const [badgesRow] = await db.select({ n: count() }).from(userBadges).where(eq(userBadges.userId, owner.userId));
  const [wallSentRow] = await db
    .select({ n: count() })
    .from(profileMessages)
    .where(eq(profileMessages.authorId, owner.userId));
  const betaRows = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(and(eq(userRoles.userId, owner.userId), eq(userRoles.role, "beta")));
  const now = Date.now();
  return {
    onlineSeconds: profile?.onlineSeconds ?? 0,
    postsTotal: Number(postsRow?.n ?? 0),
    cfgPosts: Number(cfgRow?.n ?? 0),
    mediaPosts: Number(mediaRow?.n ?? 0),
    supportReplies: Number(repliesRow?.n ?? 0),
    accountDays: Math.max(0, Math.floor((now - new Date(user.createdAt).getTime()) / 86400000)),
    hasSubscription: Number(subsRow?.n ?? 0) > 0 || owner.isAdmin,
    wallReceived: Number(wallRow?.n ?? 0),
    bio: profile?.bio ?? "",
    avatarUrl: profile?.avatarUrl ?? null,
    bannerUrl: profile?.bannerUrl ?? null,
    socialLink: profile?.socialLink ?? "",
    tgLink: profile?.tgLink ?? "",
    youtubeLink: profile?.youtubeLink ?? "",
    discordLink: profile?.discordLink ?? "",
    vkLink: profile?.vkLink ?? "",
    badgesCount: Number(badgesRow?.n ?? 0),
    downloadsCount: profile?.downloadsCount ?? 0,
    streakDays: profile?.streakDays ?? 0,
    weather: profile?.weather ?? "none",
    petEnabled: Boolean(profile?.petEnabled),
    theme: profile?.theme ?? "violet",
    isBeta: betaRows.length > 0,
    wallSent: Number(wallSentRow?.n ?? 0),
  };
}

/** Catalog slugs whose condition holds for the given stats. */
export function unlockedSlugs(stats: AchievementStats): string[] {
  const out: string[] = [];
  if (stats.postsTotal >= 1) out.push("first-post");
  if (stats.cfgPosts >= 1) out.push("pioneer");
  if (stats.bio.trim()) out.push("pretty");
  const anySocial = stats.socialLink.trim() || stats.tgLink.trim() || stats.youtubeLink.trim() || stats.discordLink.trim() || stats.vkLink.trim();
  if (stats.avatarUrl && stats.bannerUrl && stats.bio.trim() && anySocial) out.push("gold");
  if (stats.hasSubscription) out.push("premium");
  if (stats.wallReceived >= 1) out.push("favorite");
  if (stats.onlineSeconds >= 100 * 3600) out.push("persistent");
  if (stats.onlineSeconds >= 350 * 3600) out.push("timer");
  if (stats.postsTotal >= 10) out.push("author");
  if (stats.cfgPosts >= 25) out.push("kfg-master");
  if (stats.mediaPosts >= 3) out.push("media-star");
  if (stats.supportReplies >= 5) out.push("helper");
  if (stats.accountDays >= 365) out.push("veteran");
  if (stats.avatarUrl && stats.bannerUrl) out.push("artist");
  if (stats.weather !== "none") out.push("meteorologist");
  if (stats.petEnabled) out.push("pet-friend");
  if (stats.theme !== "violet") out.push("recolor");
  if (stats.downloadsCount >= 1) out.push("download-first");
  if (stats.downloadsCount >= 25) out.push("archivist");
  if (stats.streakDays >= 7) out.push("streak-7");
  if (stats.streakDays >= 30) out.push("streak-30");
  if (stats.isBeta) out.push("beta-tester");
  if (stats.wallSent >= 10) out.push("mailman");
  if (stats.badgesCount >= BADGE_CATALOG.length - 1) out.push("legend");
  return out;
}

/** Human-readable progress line for the quests panel. */
export function progressText(id: string, s: AchievementStats): string {
  const hours = Math.floor(s.onlineSeconds / 3600);
  switch (id) {
    case "timer": return `${hours} / 350 ч`;
    case "persistent": return `${hours} / 100 ч`;
    case "pioneer": return s.cfgPosts ? "Готово" : "Нет КФГ";
    case "kfg-master": return `${s.cfgPosts} / 25`;
    case "first-post": return s.postsTotal ? "Готово" : "Нет постов";
    case "author": return `${s.postsTotal} / 10`;
    case "media-star": return `${s.mediaPosts} / 3`;
    case "helper": return `${s.supportReplies} / 5`;
    case "veteran": return `${s.accountDays} / 365 дн.`;
    case "collector": return `${s.badgesCount} / 10`;
    case "pretty": return s.bio.trim() ? "Готово" : "Описание пусто";
    case "gold": {
      const parts = [s.avatarUrl, s.bannerUrl, s.bio.trim(), s.socialLink.trim() || s.tgLink.trim() || s.youtubeLink.trim() || s.discordLink.trim() || s.vkLink.trim()].filter(Boolean).length;
      return `${parts} / 4`;
    }
    case "premium": return s.hasSubscription ? "Готово" : "Нет подписки";
    case "favorite": return s.wallReceived ? "Готово" : "Сообщений пока нет";
    case "artist": return `${[s.avatarUrl, s.bannerUrl].filter(Boolean).length} / 2`;
    case "meteorologist": return s.weather !== "none" ? "Включено" : "Погода выкл";
    case "pet-friend": return s.petEnabled ? "Включён" : "Выключен";
    case "recolor": return s.theme !== "violet" ? "Готово" : "Пока фиолет";
    case "download-first": return s.downloadsCount ? "Готово" : "Нет загрузок";
    case "archivist": return `${s.downloadsCount} / 25`;
    case "streak-7": return `${s.streakDays} / 7 дн.`;
    case "streak-30": return `${s.streakDays} / 30 дн.`;
    case "beta-tester": return s.isBeta ? "Готово" : "Нет роли";
    case "mailman": return `${s.wallSent} / 10`;
    case "legend": return `${s.badgesCount} / ${BADGE_CATALOG.length - 1}`;
    default: return "";
  }
}

export async function grantBadge(db: AppDb, userId: string, badgeId: string, byUserId?: string): Promise<boolean> {
  const def = await db.select().from(badges).where(eq(badges.id, badgeId));
  if (def.length === 0) {
    const cat = BADGE_CATALOG.find((b) => b.id === badgeId);
    if (!cat) return false;
    await db.insert(badges).values({ ...cat, custom: false }).onConflictDoNothing();
  }
  const inserted = await db
    .insert(userBadges)
    .values({ userId, badgeId, grantedBy: byUserId || null })
    .onConflictDoNothing()
    .returning();
  return inserted.length > 0;
}

export async function revokeBadge(db: AppDb, userId: string, badgeId: string): Promise<void> {
  await db.delete(userBadges).where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeId)));
}

/** Grant every badge whose quest condition now holds. Never throws. */
export async function evaluateAchievements(db: AppDb, owner: BadgeOwner): Promise<string[]> {
  try {
    const stats = await getStats(db, owner);
    if (!stats) return [];
    const granted: string[] = [];
    for (const slug of unlockedSlugs(stats)) {
      if (await grantBadge(db, owner.userId, slug)) granted.push(slug);
    }
    // Collector runs last: it may unlock thanks to badges granted just now
    // (or handed out manually by the owner in the admin panel).
    const [row] = await db.select({ n: count() }).from(userBadges).where(eq(userBadges.userId, owner.userId));
    if (Number(row?.n ?? 0) >= 10 && (await grantBadge(db, owner.userId, "collector"))) {
      granted.push("collector");
    }
    return granted;
  } catch (err) {
    console.error("achievement check failed:", err);
    return [];
  }
}

export type OwnedBadge = BadgeDef & { grantedAt: string };

export async function getUserBadges(db: AppDb, userId: string): Promise<OwnedBadge[]> {
  const rows = await db
    .select({ emoji: badges.emoji, title: badges.title, description: badges.description, color: badges.color, id: badges.id, grantedAt: userBadges.grantedAt })
    .from(userBadges)
    .innerJoin(badges, eq(userBadges.badgeId, badges.id))
    .where(eq(userBadges.userId, userId))
    .orderBy(userBadges.grantedAt);
  return rows.map((r: (typeof rows)[number]) => ({
    id: r.id,
    emoji: r.emoji,
    title: r.title,
    description: r.description,
    color: r.color,
    grantedAt: r.grantedAt as unknown as string,
  }));
}

/** Badge map for many users at once (chat avatars etc.). */
export async function getBadgesForUsers(
  db: AppDb,
  userIds: string[]
): Promise<Map<string, OwnedBadge[]>> {
  const map = new Map<string, OwnedBadge[]>();
  if (userIds.length === 0) return map;
  const rows = await db
    .select({
      userId: userBadges.userId,
      id: badges.id,
      emoji: badges.emoji,
      title: badges.title,
      description: badges.description,
      color: badges.color,
      grantedAt: userBadges.grantedAt,
    })
    .from(userBadges)
    .innerJoin(badges, eq(userBadges.badgeId, badges.id))
    .orderBy(userBadges.grantedAt);
  for (const r of rows as (typeof rows)[number][]) {
    if (!userIds.includes(r.userId)) continue;
    const list = map.get(r.userId) || [];
    list.push({
      id: r.id,
      emoji: r.emoji,
      title: r.title,
      description: r.description,
      color: r.color,
      grantedAt: r.grantedAt as unknown as string,
    });
    map.set(r.userId, list);
  }
  return map;
}
