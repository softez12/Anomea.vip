import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { ensureSchema, ensureAdminAccount, getDb } from "@/db";
import { users } from "@/db/schema";
import { getSession, isOwner, OWNER_USERNAME } from "@/lib/auth";

/**
 * POST — create or refresh the owner account.
 * Allowed only for the owner's own session, or on first run when the owner
 * account does not exist yet. Anyone else gets 403.
 */
export async function POST() {
  try {
    await ensureSchema();
    const db = await getDb();
    const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.username, OWNER_USERNAME));
    if (owner && !isOwner(await getSession())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ensureAdminAccount();
    return NextResponse.json({
      success: true,
      message: "Admin account is ready",
      username: OWNER_USERNAME,
    });
  } catch (error) {
    console.error("Setup error:", error);
    return NextResponse.json({ error: "Setup failed: database is not reachable" }, { status: 500 });
  }
}
