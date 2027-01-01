import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { users, subscriptions, type Subscription } from "@/db/schema";
import { displayRoles, getUserRoles } from "@/lib/roles";
import { canManageTickets } from "@/lib/support";
import { getHwidBinding, HWID_MISMATCH_MESSAGE, verifyHwidHeader } from "@/lib/hwid";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let createdAt: string | null = null;
  let uid: number | null = null;
  let roles: string[] = displayRoles(session, []);
  let manageTickets = false;
  let subscription: { plan: string; expiresAt: string; daysLeft: number } | null = null;
  let hwid: string | null = null;

  try {
    await ensureSchema();
    const db = await getDb();

    // The loader sends X-HWID on every request: it must match the binding.
    const hwidHeader = (await headers()).get("x-hwid");
    if (hwidHeader) {
      const check = await verifyHwidHeader(db, session.userId, hwidHeader);
      if (check.status === "mismatch") {
        return NextResponse.json(
          { error: HWID_MISMATCH_MESSAGE, code: "HWID_MISMATCH" },
          { status: 403 }
        );
      }
      if (check.status === "invalid") {
        return NextResponse.json({ error: "Некорректный HWID", code: "HWID_INVALID" }, { status: 400 });
      }
    }

    // All four lookups are independent — run them in one parallel batch.
    const [binding, userRows, extraRoles, rows] = await Promise.all([
      getHwidBinding(db, session.userId),
      db
        .select({ createdAt: users.createdAt, uid: users.uid })
        .from(users)
        .where(eq(users.id, session.userId)),
      getUserRoles(db, session.userId),
      db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, session.userId))
        .orderBy(desc(subscriptions.createdAt)),
    ]);

    hwid = binding?.hwid ?? null;

    const user = userRows[0];
    if (user) {
      createdAt = user.createdAt as unknown as string;
      uid = typeof user.uid === "number" ? user.uid : null;
    }
    roles = displayRoles(session, extraRoles);
    manageTickets = canManageTickets(session, extraRoles);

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
    uid,
    createdAt,
    subscription,
    roles,
    canManageTickets: manageTickets,
    hwid,
  });
}
