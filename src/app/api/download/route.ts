import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { canDownloadDll, dllDownloadResponse, getActiveDll } from "@/lib/dll";
import { profiles } from "@/db/schema";
import { sql } from "drizzle-orm";
import { evaluateAchievements } from "@/lib/achievements";

/** Cabinet download: serves the active loader DLL to the owner and subscribed members. */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const db = await getDb();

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

  const dll = await getActiveDll(db);
  if (!dll) {
    return NextResponse.json({ error: "DLL ещё не загружен на сервер" }, { status: 404 });
  }

  return dllDownloadResponse(dll);
}
