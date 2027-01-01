import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { canDownloadDll } from "@/lib/dll";
import { getActiveLoader, getActiveLoaderMeta, loaderDownloadResponse } from "@/lib/loader-exe";
import { profiles } from "@/db/schema";
import { sql } from "drizzle-orm";
import { evaluateAchievements } from "@/lib/achievements";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Cabinet download: serves the active Loader.exe to the owner and subscribed
 * members. `?meta=1` returns the loader metadata for the dashboard.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const db = await getDb();

  if (new URL(req.url).searchParams.get("meta") === "1") {
    // Meta only: never load the binary payload for this response.
    const loader = await getActiveLoaderMeta(db);
    return NextResponse.json({ loader });
  }

  if (!(await canDownloadDll(db, session))) {
    return NextResponse.json(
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
    return NextResponse.json({ error: "Лоадер ещё не загружен на сервер" }, { status: 404 });
  }

  return loaderDownloadResponse(loader);
}
