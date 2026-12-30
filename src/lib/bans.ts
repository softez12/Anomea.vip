import { eq } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import { userBans } from "@/db/schema";

/** True if the account is banned. Fails open on DB errors so pages still render. */
export async function isUserBanned(userId: string): Promise<boolean> {
  try {
    await ensureSchema();
    const db = await getDb();
    const [row] = await db.select().from(userBans).where(eq(userBans.userId, userId));
    return Boolean(row);
  } catch (err) {
    console.error("ban check failed:", err);
    return false;
  }
}
