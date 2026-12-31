import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { getSession, isOwner } from "@/lib/auth";
import { activateLoader, deleteLoaderRelease, listLoaderReleases } from "@/lib/loader-exe";

/** Loader.exe releases management. Owner (ShowYT) only. */

export async function GET() {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureSchema();
  const db = await getDb();
  return NextResponse.json({ releases: await listLoaderReleases(db) });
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
  const meta = await activateLoader(db, id);
  if (!meta) {
    return NextResponse.json({ error: "Релиз не найден" }, { status: 404 });
  }
  return NextResponse.json({ success: true, loader: meta });
}

/** Body: { id } — removes a loader release. */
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
  await deleteLoaderRelease(db, id);
  return NextResponse.json({ success: true });
}
