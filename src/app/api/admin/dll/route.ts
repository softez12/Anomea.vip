import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { getSession, isOwner } from "@/lib/auth";
import { activateDll, deleteDllRelease, listDllReleases } from "@/lib/dll";

/** DLL releases management. Owner (ShowYT) only. */

export async function GET() {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureSchema();
  const db = await getDb();
  return NextResponse.json({ releases: await listDllReleases(db) });
}

/** Body: { id } — makes the chosen release the active (downloadable) one. */
export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "ID required" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  const meta = await activateDll(db, id);
  if (!meta) {
    return NextResponse.json({ error: "Релиз не найден" }, { status: 404 });
  }
  return NextResponse.json({ success: true, dll: meta });
}

/** Body: { id } — removes a release. */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "ID required" }, { status: 400 });
  }

  await ensureSchema();
  const db = await getDb();
  await deleteDllRelease(db, id);
  return NextResponse.json({ success: true });
}
