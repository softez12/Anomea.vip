import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { users, subscriptions, type Subscription } from "@/db/schema";
import { displayRoles, getUserRoles } from "@/lib/roles";
import { canManageTickets } from "@/lib/support";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let createdAt: string | null = null;
  let roles: string[] = displayRoles(session, []);
  let manageTickets = false;
  let subscription: { plan: string; expiresAt: string; daysLeft: number } | null = null;

  try {
    await ensureSchema();
    const db = await getDb();
    const [user] = await db
      .select({ createdAt: users.createdAt })
      .from(users)
      .where(eq(users.id, session.userId));
    if (user) createdAt = user.createdAt as unknown as string;
    const extraRoles = await getUserRoles(db, session.userId);
    roles = displayRoles(session, extraRoles);
    manageTickets = canManageTickets(session, extraRoles);

    const rows = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, session.userId))
      .orderBy(desc(subscriptions.createdAt));
    const now = new Date();
    const active = rows.find((r: Subscription) => new Date(r.expiresAt) > now);
    if (active) {
      subscription = {
        plan: active.plan,
        expiresAt: active.expiresAt as unknown as string,
        daysLeft: Math.max(
          0,
          Math.ceil((new Date(active.expiresAt).getTime() - now.getTime()) / 86400000)
        ),
      };
    }
  } catch {
    // Profile extras are best-effort; the session itself is already valid.
  }

  return NextResponse.json({
    userId: session.userId,
    username: session.username,
    isAdmin: session.isAdmin,
    createdAt,
    subscription,
    roles,
    canManageTickets: manageTickets,
  });
}
