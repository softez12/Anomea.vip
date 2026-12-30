import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { inviteCodes, users } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

export async function GET() {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureSchema();

  const db = await getDb();
  const codes = await db
    .select({
      id: inviteCodes.id,
      code: inviteCodes.code,
      usedBy: inviteCodes.usedBy,
      usedAt: inviteCodes.usedAt,
      createdAt: inviteCodes.createdAt,
      usedByUsername: users.username,
    })
    .from(inviteCodes)
    .leftJoin(users, eq(inviteCodes.usedBy, users.id))
    .orderBy(inviteCodes.createdAt);

  return NextResponse.json({ codes });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();

  const body = await req.json().catch(() => ({}));
  // Cap the batch size so a single request cannot flood the table.
  const count = Math.min(Math.max(Number(body.count) || 1, 1), 20);

  const newCodes = [];
  for (let i = 0; i < count; i++) {
    const code = `NXS-${uuidv4().split("-")[0].toUpperCase()}-${uuidv4().split("-")[1].toUpperCase()}`;
    newCodes.push({ id: uuidv4(), code, createdBy: session!.userId });
  }

  const inserted = await db.insert(inviteCodes).values(newCodes).returning();
  return NextResponse.json({ codes: inserted });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();

  const { id } = await req.json();
  if (!id) {
    return NextResponse.json({ error: "ID required" }, { status: 400 });
  }

  await db.delete(inviteCodes).where(eq(inviteCodes.id, id));
  return NextResponse.json({ success: true });
}
