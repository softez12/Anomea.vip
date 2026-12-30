import { eq } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import { userBans } from "@/db/schema";

// Ban status is checked on almost every request (via getSession), so it is
// cached in-process for a few seconds to avoid a DB round-trip per request.
// A freshly banned user loses access within CACHE_TTL_MS at worst.
const CACHE_TTL_MS = 15_000;
const cache = new Map<string, { banned: boolean; at: number }>();

/** True if the account is banned. Fails open on DB errors so pages still render. */
export async function isUserBanned(userId: string): Promise<boolean> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.banned;
  try {
    await ensureSchema();
    const db = await getDb();
    const [row] = await db.select().from(userBans).where(eq(userBans.userId, userId));
    const banned = Boolean(row);
    cache.set(userId, { banned, at: Date.now() });
    return banned;
  } catch (err) {
    console.error("ban check failed:", err);
    return false;
  }
}
