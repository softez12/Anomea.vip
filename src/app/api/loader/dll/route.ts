import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema } from "@/db";
import { getSession } from "@/lib/auth";
import { canDownloadDll, dllDownloadResponse, getActiveDll, getActiveDllMeta } from "@/lib/dll";
import {
  HWID_MISMATCH_MESSAGE,
  HWID_REQUIRED_MESSAGE,
  verifyHwidHeader,
} from "@/lib/hwid";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Loader endpoint.
 *   GET /api/loader/dll?meta=1 -> { dll: { filename, version, size, sha256, createdAt } }
 *   GET /api/loader/dll        -> the active DLL binary + X-Dll-* headers
 * Requires a valid session (Bearer token or cookie) and an active subscription
 * (the owner ShowYT always has access).
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const db = await getDb();

  // Loader-only endpoint: a matching X-HWID header is mandatory.
  const hwidHeader = (await headers()).get("x-hwid");
  const hwidCheck = await verifyHwidHeader(db, session.userId, hwidHeader);
  if (hwidCheck.status === "missing") {
    return NextResponse.json(
      { error: HWID_REQUIRED_MESSAGE, code: "HWID_REQUIRED" },
      { status: 403 }
    );
  }
  if (hwidCheck.status === "invalid") {
    return NextResponse.json({ error: "Некорректный HWID", code: "HWID_INVALID" }, { status: 400 });
  }
  if (hwidCheck.status === "mismatch") {
    return NextResponse.json(
      { error: HWID_MISMATCH_MESSAGE, code: "HWID_MISMATCH" },
      { status: 403 }
    );
  }

  if (!(await canDownloadDll(db, session))) {
    return NextResponse.json(
      { error: "Скачивание доступно только с активной подпиской" },
      { status: 402 }
    );
  }

  if (new URL(req.url).searchParams.get("meta") === "1") {
    // Meta only: never load the binary payload for this response.
    const meta = await getActiveDllMeta(db);
    if (!meta) {
      return NextResponse.json({ error: "DLL ещё не загружен на сервер" }, { status: 404 });
    }
    return NextResponse.json({ dll: meta });
  }

  const dll = await getActiveDll(db);
  if (!dll) {
    return NextResponse.json({ error: "DLL ещё не загружен на сервер" }, { status: 404 });
  }

  return dllDownloadResponse(dll);
}
