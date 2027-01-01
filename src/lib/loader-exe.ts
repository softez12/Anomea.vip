import { desc, eq, inArray, lt } from "drizzle-orm";
import { type AppDb } from "@/db";
import {
  loaderReleases,
  loaderUploadChunks,
  loaderUploads,
  users,
  type LoaderRelease,
} from "@/db/schema";
import { decryptDllPayload, encryptDllPayload, sha256Hex, toBuffer } from "@/lib/dll";

/**
 * Loader executable (Loader.exe) storage. Files live in PostgreSQL (BYTEA) and
 * are encrypted at rest with the same DLL_STORAGE_KEY (AES-256-GCM) as the DLL
 * releases. Uploads go in chunks to stay below the hosting body limit; the
 * assembled file must be a PE (MZ) image. Only the owner uploads, and the
 * active release is served to the owner and subscribed members from the site.
 */
export const MAX_LOADER_SIZE = 128 * 1024 * 1024;
/** 2.5 MiB raw -> ~3.5 MB base64 JSON, below Vercel's 4.5 MB body limit. */
export const LOADER_CHUNK_SIZE = 2_621_440;
export const MAX_LOADER_CHUNKS = Math.ceil(MAX_LOADER_SIZE / LOADER_CHUNK_SIZE);

const STALE_UPLOAD_MS = 24 * 60 * 60 * 1000;
const MAX_FILENAME = 100;

export interface LoaderExeMeta {
  id: string;
  filename: string;
  version: string | null;
  size: number;
  sha256: string;
  isActive: boolean;
  createdAt: string;
  uploadedByUsername?: string | null;
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime()) ? String(value ?? "") : parsed.toISOString();
}

/** Safe display/store filename ending in ".exe", or null if nothing usable is left. */
export function sanitizeLoaderFilename(raw: string): string | null {
  const base = String(raw || "").split(/[\\/]/).pop() || "";
  let name = base.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^\.+/, "").slice(0, MAX_FILENAME);
  if (!name) return null;
  if (!/\.exe$/i.test(name)) name = `${name}.exe`;
  return name.length >= 5 ? name : null;
}

type MetaSource = {
  id: string;
  filename: string;
  version: string | null;
  size: number;
  sha256: string;
  isActive: boolean;
  createdAt: unknown;
};

export function toLoaderMeta(row: MetaSource, uploadedByUsername?: string | null): LoaderExeMeta {
  return {
    id: row.id,
    filename: row.filename,
    version: row.version,
    size: row.size,
    sha256: row.sha256,
    isActive: row.isActive,
    createdAt: isoDate(row.createdAt),
    ...(uploadedByUsername !== undefined ? { uploadedByUsername } : {}),
  };
}

/** Every loader release, newest first, without the binary payload. */
export async function listLoaderReleases(db: AppDb): Promise<LoaderExeMeta[]> {
  const rows = await db
    .select({
      id: loaderReleases.id,
      filename: loaderReleases.filename,
      version: loaderReleases.version,
      size: loaderReleases.size,
      sha256: loaderReleases.sha256,
      isActive: loaderReleases.isActive,
      createdAt: loaderReleases.createdAt,
      uploadedByUsername: users.username,
    })
    .from(loaderReleases)
    .leftJoin(users, eq(loaderReleases.uploadedBy, users.id))
    .orderBy(desc(loaderReleases.createdAt));

  return rows.map((r: (typeof rows)[number]) =>
    toLoaderMeta(r, r.uploadedByUsername ?? null)
  );
}

/** The loader executable the site hands out, with its binary payload. */
export async function getActiveLoader(db: AppDb): Promise<LoaderRelease | null> {
  const [row] = await db
    .select()
    .from(loaderReleases)
    .where(eq(loaderReleases.isActive, true))
    .orderBy(desc(loaderReleases.createdAt))
    .limit(1);
  return (row as LoaderRelease | undefined) ?? null;
}

/**
 * Metadata of the active loader only. The full row holds the 70+ MB BYTEA
 * payload, so meta requests must never select it (that alone took seconds).
 */
export async function getActiveLoaderMeta(db: AppDb): Promise<LoaderExeMeta | null> {
  const [row] = await db
    .select({
      id: loaderReleases.id,
      filename: loaderReleases.filename,
      version: loaderReleases.version,
      size: loaderReleases.size,
      sha256: loaderReleases.sha256,
      isActive: loaderReleases.isActive,
      createdAt: loaderReleases.createdAt,
    })
    .from(loaderReleases)
    .where(eq(loaderReleases.isActive, true))
    .orderBy(desc(loaderReleases.createdAt))
    .limit(1);
  return row ? toLoaderMeta(row) : null;
}

/** Stores a new loader release and makes it the active one (previous ones are kept as history). */
export async function saveLoaderRelease(
  db: AppDb,
  input: { filename: string; version: string | null; data: Buffer; uploadedBy: string }
): Promise<LoaderExeMeta> {
  await db.update(loaderReleases).set({ isActive: false }).where(eq(loaderReleases.isActive, true));
  const [created] = await db
    .insert(loaderReleases)
    .values({
      filename: input.filename,
      version: input.version,
      size: input.data.length,
      sha256: sha256Hex(input.data),
      data: encryptDllPayload(input.data),
      isActive: true,
      uploadedBy: input.uploadedBy,
    })
    .returning();
  return toLoaderMeta(created as unknown as LoaderRelease);
}

export async function activateLoader(db: AppDb, id: string): Promise<LoaderExeMeta | null> {
  const [target] = await db
    .select({ id: loaderReleases.id })
    .from(loaderReleases)
    .where(eq(loaderReleases.id, id));
  if (!target) return null;

  await db.update(loaderReleases).set({ isActive: false }).where(eq(loaderReleases.isActive, true));
  await db.update(loaderReleases).set({ isActive: true }).where(eq(loaderReleases.id, id));

  const [row] = await db
    .select({
      id: loaderReleases.id,
      filename: loaderReleases.filename,
      version: loaderReleases.version,
      size: loaderReleases.size,
      sha256: loaderReleases.sha256,
      isActive: loaderReleases.isActive,
      createdAt: loaderReleases.createdAt,
    })
    .from(loaderReleases)
    .where(eq(loaderReleases.id, id));
  return row ? toLoaderMeta(row) : null;
}

export async function deleteLoaderRelease(db: AppDb, id: string): Promise<void> {
  await db.delete(loaderReleases).where(eq(loaderReleases.id, id));
}

function asciiHeader(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, "").slice(0, 80);
}

/** Binary response for the active Loader.exe, with headers the browser can verify. */
export function loaderDownloadResponse(row: LoaderRelease): Response {
  const buf = decryptDllPayload(toBuffer(row.data));
  const filename = sanitizeLoaderFilename(row.filename) || "Loader.exe";
  const headers = new Headers({
    "Content-Type": "application/vnd.microsoft.portable-executable",
    "Content-Length": String(buf.length),
    "Content-Disposition": `attachment; filename="${filename}"`,
    "X-Loader-Filename": encodeURIComponent(filename),
    "X-Loader-Version": asciiHeader(row.version || ""),
    "X-Loader-Sha256": row.sha256,
    "X-Loader-Size": String(buf.length),
    "Cache-Control": "no-store",
  });
  return new Response(new Uint8Array(buf), { status: 200, headers });
}

/** Drops unfinished upload sessions older than a day so chunk rows do not pile up. */
export async function cleanupStaleLoaderUploads(db: AppDb): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - STALE_UPLOAD_MS);
    const stale = await db
      .select({ id: loaderUploads.id })
      .from(loaderUploads)
      .where(lt(loaderUploads.createdAt, cutoff));
    if (stale.length === 0) return;
    const ids = stale.map((s: { id: string }) => s.id);
    await db.delete(loaderUploadChunks).where(inArray(loaderUploadChunks.uploadId, ids));
    await db.delete(loaderUploads).where(inArray(loaderUploads.id, ids));
  } catch (err) {
    console.error("cleanupStaleLoaderUploads failed:", err);
  }
}
