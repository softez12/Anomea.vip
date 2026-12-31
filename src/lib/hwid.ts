import { eq } from "drizzle-orm";
import { type AppDb } from "@/db";
import { hwidBindings } from "@/db/schema";

/** Loader HWID: 16..64 hex characters (the loader sends 32 uppercase hex). */
export const HWID_PATTERN = /^[A-F0-9]{16,64}$/;

export const HWID_MISMATCH_MESSAGE =
  "Этот аккаунт привязан к другому компьютеру. Сбросьте HWID в личном кабинете на сайте.";
export const HWID_REQUIRED_MESSAGE = "HWID не передан. Запускайте чит только через лоадер.";

export function normalizeHwid(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toUpperCase();
  return HWID_PATTERN.test(value) ? value : null;
}

/** Short display form: first 12 and last 4 characters. */
export function maskHwid(hwid: string | null | undefined): string | null {
  if (!hwid) return null;
  if (hwid.length <= 18) return hwid;
  return `${hwid.slice(0, 12)}…${hwid.slice(-4)}`;
}

export async function getHwidBinding(
  db: AppDb,
  userId: string
): Promise<{ hwid: string; boundAt: Date } | null> {
  const [row] = await db
    .select({ hwid: hwidBindings.hwid, boundAt: hwidBindings.boundAt })
    .from(hwidBindings)
    .where(eq(hwidBindings.userId, userId));
  return (row as { hwid: string; boundAt: Date } | undefined) ?? null;
}

export type LoginBindResult =
  | { ok: true; hwid: string; boundNow: boolean }
  | { ok: false; reason: "invalid" | "mismatch" };

/**
 * Login-time binding: the first valid HWID is remembered, a different one is
 * refused. Called only when the client actually sent an HWID (the desktop
 * loader does; the website login does not, so the cabinet stays reachable
 * from any browser to reset the binding).
 */
export async function bindOrVerifyHwid(
  db: AppDb,
  userId: string,
  rawHwid: unknown
): Promise<LoginBindResult> {
  const hwid = normalizeHwid(rawHwid);
  if (!hwid) return { ok: false, reason: "invalid" };

  const existing = await getHwidBinding(db, userId);
  if (!existing) {
    await db.insert(hwidBindings).values({ userId, hwid });
    return { ok: true, hwid, boundNow: true };
  }
  if (existing.hwid.toUpperCase() !== hwid) {
    return { ok: false, reason: "mismatch" };
  }
  await db.update(hwidBindings).set({ lastSeenAt: new Date() }).where(eq(hwidBindings.userId, userId));
  return { ok: true, hwid, boundNow: false };
}

export type HwidHeaderCheck =
  | { status: "ok" }
  | { status: "missing" }
  | { status: "invalid" }
  | { status: "mismatch" };

/**
 * Check for loader endpoints. When the request carries X-HWID it must match
 * the binding (or become the binding if the account has none yet).
 */
export async function verifyHwidHeader(
  db: AppDb,
  userId: string,
  rawHwid: unknown
): Promise<HwidHeaderCheck> {
  const raw = typeof rawHwid === "string" ? rawHwid.trim() : "";
  if (!raw) return { status: "missing" };
  const hwid = normalizeHwid(raw);
  if (!hwid) return { status: "invalid" };

  const existing = await getHwidBinding(db, userId);
  if (!existing) {
    await db.insert(hwidBindings).values({ userId, hwid });
    return { status: "ok" };
  }
  if (existing.hwid.toUpperCase() !== hwid) return { status: "mismatch" };
  await db.update(hwidBindings).set({ lastSeenAt: new Date() }).where(eq(hwidBindings.userId, userId));
  return { status: "ok" };
}

export async function resetHwid(db: AppDb, userId: string): Promise<void> {
  await db.delete(hwidBindings).where(eq(hwidBindings.userId, userId));
}
