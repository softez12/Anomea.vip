import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { desc, eq, inArray, lt } from "drizzle-orm";
import { type AppDb } from "@/db";
import { dllReleases, dllUploadChunks, dllUploads, users, type DllRelease } from "@/db/schema";
import { getActiveSubscription } from "@/lib/subscription";
import { isOwner, type JWTPayload } from "@/lib/auth";

/**
 * Loader DLL storage. Files live in PostgreSQL (BYTEA), so the server needs no
 * external file store. Uploads are sent in chunks to stay below the hosting
 * request-body limit; the assembled file must be a PE (MZ) image.
 */
export const MAX_DLL_SIZE = 64 * 1024 * 1024;
/** 2.5 MiB raw -> ~3.5 MB base64 JSON, below Vercel's 4.5 MB body limit. */
export const DLL_CHUNK_SIZE = 2_621_440;
export const MAX_DLL_CHUNKS = Math.ceil(MAX_DLL_SIZE / DLL_CHUNK_SIZE);

const STALE_UPLOAD_MS = 24 * 60 * 60 * 1000;
const MAX_FILENAME = 100;

export interface DllMeta {
  id: string;
  filename: string;
  version: string | null;
  size: number;
  sha256: string;
  isActive: boolean;
  createdAt: string;
  uploadedByUsername?: string | null;
}

export function toBuffer(value: Buffer | Uint8Array | null | undefined): Buffer {
  if (!value) return Buffer.alloc(0);
  return Buffer.isBuffer(value) ? value : Buffer.from(value);
}

/* ------------------------------------------------------------------ */
/* Encryption at rest (optional, enabled by DLL_STORAGE_KEY)           */
/* ------------------------------------------------------------------ */

/** Encrypted storage format: magic (10) + IV (12) + GCM tag (16) + ciphertext. */
const ENC_MAGIC = Buffer.from("ANOMEADLL1", "ascii");
const IV_LEN = 12;
const TAG_LEN = 16;

/** 32-byte key from DLL_STORAGE_KEY: base64 of 32 bytes, or SHA-256 of the string. */
function dllStorageKey(): Buffer | null {
  const raw = process.env.DLL_STORAGE_KEY;
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  try {
    const decoded = Buffer.from(trimmed, "base64");
    if (decoded.length === 32) return decoded;
  } catch {
    // not base64 - fall through to hashing
  }
  return createHash("sha256").update(trimmed, "utf8").digest();
}

export function isDllEncryptionEnabled(): boolean {
  return dllStorageKey() !== null;
}

/** AES-256-GCM at rest. Without DLL_STORAGE_KEY the payload is stored as is. */
export function encryptDllPayload(data: Buffer): Buffer {
  const key = dllStorageKey();
  if (!key) return data;
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(ENC_MAGIC);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([ENC_MAGIC, iv, cipher.getAuthTag(), encrypted]);
}

/** Decrypts encrypted releases; legacy plaintext rows (MZ...) are returned unchanged. */
export function decryptDllPayload(stored: Buffer): Buffer {
  if (stored.length < ENC_MAGIC.length || !stored.subarray(0, ENC_MAGIC.length).equals(ENC_MAGIC)) {
    return stored;
  }
  const key = dllStorageKey();
  if (!key) {
    throw new Error("DLL_STORAGE_KEY is not configured but the stored DLL is encrypted");
  }
  const iv = stored.subarray(ENC_MAGIC.length, ENC_MAGIC.length + IV_LEN);
  const tag = stored.subarray(ENC_MAGIC.length + IV_LEN, ENC_MAGIC.length + IV_LEN + TAG_LEN);
  const encrypted = stored.subarray(ENC_MAGIC.length + IV_LEN + TAG_LEN);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(ENC_MAGIC);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export function sha256Hex(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/** Safe display/store filename ending in ".dll", or null if nothing usable is left. */
export function sanitizeDllFilename(raw: string): string | null {
  const base = String(raw || "").split(/[\\/]/).pop() || "";
  let name = base.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^\.+/, "").slice(0, MAX_FILENAME);
  if (!name) return null;
  if (!/\.dll$/i.test(name)) name = `${name}.dll`;
  return name.length >= 5 ? name : null;
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime()) ? String(value ?? "") : parsed.toISOString();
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

export function toDllMeta(row: MetaSource, uploadedByUsername?: string | null): DllMeta {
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

/** Every release, newest first, without the binary payload. */
export async function listDllReleases(db: AppDb): Promise<DllMeta[]> {
  const rows = await db
    .select({
      id: dllReleases.id,
      filename: dllReleases.filename,
      version: dllReleases.version,
      size: dllReleases.size,
      sha256: dllReleases.sha256,
      isActive: dllReleases.isActive,
      createdAt: dllReleases.createdAt,
      uploadedByUsername: users.username,
    })
    .from(dllReleases)
    .leftJoin(users, eq(dllReleases.uploadedBy, users.id))
    .orderBy(desc(dllReleases.createdAt));

  return rows.map((r: (typeof rows)[number]) =>
    toDllMeta(r, r.uploadedByUsername ?? null)
  );
}

/** The release the loader downloads, with its binary payload. */
export async function getActiveDll(db: AppDb): Promise<DllRelease | null> {
  const [row] = await db
    .select()
    .from(dllReleases)
    .where(eq(dllReleases.isActive, true))
    .orderBy(desc(dllReleases.createdAt))
    .limit(1);
  return (row as DllRelease | undefined) ?? null;
}

/**
 * Metadata of the active DLL only. Selecting the full row pulls the whole
 * binary payload (tens of MB) from the database, which is slow — meta
 * requests must use this narrow query instead.
 */
export async function getActiveDllMeta(db: AppDb): Promise<DllMeta | null> {
  const [row] = await db
    .select({
      id: dllReleases.id,
      filename: dllReleases.filename,
      version: dllReleases.version,
      size: dllReleases.size,
      sha256: dllReleases.sha256,
      isActive: dllReleases.isActive,
      createdAt: dllReleases.createdAt,
    })
    .from(dllReleases)
    .where(eq(dllReleases.isActive, true))
    .orderBy(desc(dllReleases.createdAt))
    .limit(1);
  return row ? toDllMeta(row) : null;
}

/** Stores a new release and makes it the active one (previous ones are kept as history). */
export async function saveDllRelease(
  db: AppDb,
  input: { filename: string; version: string | null; data: Buffer; uploadedBy: string }
): Promise<DllMeta> {
  await db.update(dllReleases).set({ isActive: false }).where(eq(dllReleases.isActive, true));
  const [created] = await db
    .insert(dllReleases)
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
  return toDllMeta(created as unknown as DllRelease);
}

export async function activateDll(db: AppDb, id: string): Promise<DllMeta | null> {
  const [target] = await db
    .select({ id: dllReleases.id })
    .from(dllReleases)
    .where(eq(dllReleases.id, id));
  if (!target) return null;

  await db.update(dllReleases).set({ isActive: false }).where(eq(dllReleases.isActive, true));
  await db.update(dllReleases).set({ isActive: true }).where(eq(dllReleases.id, id));

  const [row] = await db
    .select({
      id: dllReleases.id,
      filename: dllReleases.filename,
      version: dllReleases.version,
      size: dllReleases.size,
      sha256: dllReleases.sha256,
      isActive: dllReleases.isActive,
      createdAt: dllReleases.createdAt,
    })
    .from(dllReleases)
    .where(eq(dllReleases.id, id));
  return row ? toDllMeta(row) : null;
}

export async function deleteDllRelease(db: AppDb, id: string): Promise<void> {
  await db.delete(dllReleases).where(eq(dllReleases.id, id));
}

/** Owner always has access; members need an active subscription. */
export async function canDownloadDll(db: AppDb, session: JWTPayload): Promise<boolean> {
  if (isOwner(session)) return true;
  const active = await getActiveSubscription(db, session.userId);
  return Boolean(active);
}

function asciiHeader(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, "").slice(0, 80);
}

/** Binary response for the active DLL, with headers the loader verifies. */
export function dllDownloadResponse(row: DllRelease): Response {
  const buf = decryptDllPayload(toBuffer(row.data));
  const filename = sanitizeDllFilename(row.filename) || "module.dll";
  const headers = new Headers({
    "Content-Type": "application/octet-stream",
    "Content-Length": String(buf.length),
    "Content-Disposition": `attachment; filename="${filename}"`,
    "X-Dll-Filename": encodeURIComponent(filename),
    "X-Dll-Version": asciiHeader(row.version || ""),
    "X-Dll-Sha256": row.sha256,
    "X-Dll-Size": String(buf.length),
    "Cache-Control": "no-store",
  });
  return new Response(new Uint8Array(buf), { status: 200, headers });
}

/** Drops unfinished upload sessions older than a day so chunk rows do not pile up. */
export async function cleanupStaleUploads(db: AppDb): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - STALE_UPLOAD_MS);
    const stale = await db
      .select({ id: dllUploads.id })
      .from(dllUploads)
      .where(lt(dllUploads.createdAt, cutoff));
    if (stale.length === 0) return;
    const ids = stale.map((s: { id: string }) => s.id);
    await db.delete(dllUploadChunks).where(inArray(dllUploadChunks.uploadId, ids));
    await db.delete(dllUploads).where(inArray(dllUploads.id, ids));
  } catch (err) {
    console.error("cleanupStaleUploads failed:", err);
  }
}
