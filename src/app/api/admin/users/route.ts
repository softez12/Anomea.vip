import { NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { users, userRoles, userBans } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureSchema();

  const db = await getDb();
  const allUsers = await db
    .select({
      id: users.id,
      username: users.username,
      isAdmin: users.isAdmin,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(users.createdAt);

  const roleRows = await db.select().from(userRoles);
  const rolesByUser = new Map<string, string[]>();
  for (const r of roleRows as { userId: string; role: string }[]) {
    rolesByUser.set(r.userId, [...(rolesByUser.get(r.userId) || []), r.role]);
  }

  const banRows = await db.select().from(userBans);
  const banned = new Set<string>(banRows.map((b: { userId: string }) => b.userId));

  return NextResponse.json({
    users: allUsers.map((u: (typeof allUsers)[number]) => ({
      ...u,
      roles: rolesByUser.get(u.id) || [],
      banned: banned.has(u.id),
    })),
  });
}
