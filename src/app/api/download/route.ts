import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { canDownloadDll } from "@/lib/dll";
import { getActiveLoader, loaderDownloadResponse } from "@/lib/loader-exe";
import { profiles } from "@/db/schema";
import { sql } from "drizzle-orm";
import { evaluateAchievements } from "@/lib/achievements";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Cabinet download: serves the active Loader.exe to the owner and subscribed
 * members. The injected DLL is never handed out from the website — only the
 * loader itself downloads it (with Bearer + HWID + active subscription).
 */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const db = await getDb();

  if (!(await canDownloadDll(db, session))) {
    return Response.json(
      { error: "Скачивание доступно только с активной подпиской" },
      { status: 402 }
    );
  }

  // Count the download (quest progress), then hand out the file.
  try {
    await db
      .insert(profiles)
      .values({ userId: session.userId, downloadsCount: 1, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { downloadsCount: sql`${profiles.downloadsCount} + 1`, updatedAt: new Date() },
      });
    await evaluateAchievements(db, session);
  } catch {
    // Download itself must not fail because of quest bookkeeping.
  }

  const loader = await getActiveLoader(db);
  if (!loader) {
    return Response.json({ error: "Лоадер ещё не загружен на сервер" }, { status: 404 });
  }

  return loaderDownloadResponse(loader);
}
