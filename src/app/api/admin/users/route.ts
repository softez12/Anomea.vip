import { NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { users } from "@/db/schema";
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

  return NextResponse.json({ users: allUsers });
}
