import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import * as schema from "./schema";
import { users } from "./schema";

const databaseUrl = process.env.DATABASE_URL;

/**
 * The database is initialized lazily. Importing this module must never throw,
 * otherwise `next build` (which imports every route at build time) fails and
 * the deployed site shows a blank/black screen.
 */

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is not configured. Set the DATABASE_URL environment variable."
    );
  }
  if (!pool) {
    pool =
      globalForDb.__arenaNextJsPostgresqlPool ??
      new Pool({ connectionString: databaseUrl });
    if (process.env.NODE_ENV !== "production") {
      globalForDb.__arenaNextJsPostgresqlPool = pool;
    }
  }
  return pool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

/**
 * Creates the required tables if they do not exist yet. Safe to call on every
 * request — uses IF NOT EXISTS so the site works on a fresh database without a
 * manual migration step.
 */
export async function ensureSchema(): Promise<void> {
  const client = getPool();
  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      is_admin BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await client.query(`
    CREATE TABLE IF NOT EXISTS invite_codes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT NOT NULL UNIQUE,
      used_by UUID REFERENCES users(id),
      used_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      created_by UUID REFERENCES users(id)
    );
  `);
}

/**
 * Ensures the admin account exists with the configured credentials
 * (ADMIN_USERNAME / ADMIN_PASSWORD, defaulting to ShowYT / ghj123).
 * Called automatically so login always works out of the box.
 */
export async function ensureAdminAccount(): Promise<void> {
  const adminUsername = process.env.ADMIN_USERNAME || "ShowYT";
  const adminPassword = process.env.ADMIN_PASSWORD || "ghj123";

  const [existing] = await getDb()
    .select()
    .from(users)
    .where(eq(users.username, adminUsername));

  if (!existing) {
    await getDb().insert(users).values({
      username: adminUsername,
      password: await bcrypt.hash(adminPassword, 12),
      isAdmin: true,
    });
    return;
  }

  // Keep the configured credentials working even if the account was created
  // earlier with a different password.
  if (!(await bcrypt.compare(adminPassword, existing.password))) {
    await getDb()
      .update(users)
      .set({ password: await bcrypt.hash(adminPassword, 12) })
      .where(eq(users.username, adminUsername));
  }
}
