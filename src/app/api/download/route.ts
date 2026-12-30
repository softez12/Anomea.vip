import { NextResponse } from "next/server";
import { getSession, isOwner } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { getActiveSubscription } from "@/lib/subscription";
import { profiles } from "@/db/schema";
import { sql } from "drizzle-orm";
import { evaluateAchievements } from "@/lib/achievements";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Materials are open to the admin and to members with an active subscription.
  if (!isOwner(session)) {
    await ensureSchema();
    const db = await getDb();
    const active = await getActiveSubscription(db, session.userId);
    if (!active) {
      return NextResponse.json(
        { error: "Скачивание доступно только с активной подпиской" },
        { status: 402 }
      );
    }
  }

  // Count the download (quest progress), then hand out the file.
  try {
    await ensureSchema();
    const db = await getDb();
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

  // Return a simple text file as placeholder download
  // In production, replace with actual file content / S3 signed URL redirect
  const content = `anomea.vip — Ближе к кругу\n\nДобро пожаловать, ${session.username}.\n\nСпасибо, что вы в окружении круга.\n\n— Команда anomea.vip`;

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain",
      "Content-Disposition": `attachment; filename="anomea-welcome.txt"`,
    },
  });
}
