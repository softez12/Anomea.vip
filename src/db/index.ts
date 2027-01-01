import bcrypt from "bcryptjs";
import { and, eq, ne } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import * as schema from "./schema";
import { users } from "./schema";

/**
 * Dual-backend storage:
 *  - If DATABASE_URL is set, use PostgreSQL (production).
 *  - Otherwise fall back to an embedded SQLite database (PGLite) stored in
 *    ./.data/pglite, so the site works out of the box with zero configuration.
 *
 * Everything is initialized lazily and importing this module never throws —
 * otherwise `next build` fails and the deployed site shows a blank screen.
 */

const usePostgres = Boolean(process.env.DATABASE_URL);

/* ------------------------------------------------------------------ */
/* PostgreSQL backend                                                  */
/* ------------------------------------------------------------------ */

let pool: import("pg").Pool | undefined;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: import("pg").Pool;
};

/**
 * Splits DATABASE_URL into a clean connection string and an explicit SSL
 * config. Managed Postgres (Neon, Supabase, Vercel Postgres) normally needs
 * SSL, but `sslmode=` in the URL triggers pg's SSL-mode alias warning and can
 * hide the real error. We drop it and configure SSL in code instead.
 * Set PG_SSL_REJECT_UNAUTHORIZED=true to enforce certificate verification.
 */
function parsePgConnection(raw: string): {
  connectionString: string;
  ssl: false | { rejectUnauthorized: boolean };
} {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { connectionString: raw, ssl: { rejectUnauthorized: false } };
  }
  const sslmode = url.searchParams.get("sslmode");
  url.searchParams.delete("sslmode");
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  const wantsSsl = sslmode ? sslmode !== "disable" : !isLocal;
  const verify = process.env.PG_SSL_REJECT_UNAUTHORIZED === "true";
  return {
    connectionString: url.toString(),
    ssl: wantsSsl ? { rejectUnauthorized: verify } : false,
  };
}

function getPool(): import("pg").Pool {
  const existing = pool ?? globalForDb.__arenaNextJsPostgresqlPool;
  if (existing) {
    if (!pool) pool = existing;
    return existing;
  }
  const { connectionString, ssl } = parsePgConnection(process.env.DATABASE_URL!);
  const client = new (require("pg").Pool)({ connectionString, ssl });
  pool = client;
  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = client;
  }
  return client;
}

/* ------------------------------------------------------------------ */
/* Embedded backend (PGLite / SQLite)                                  */
/* ------------------------------------------------------------------ */

let pglite: import("@electric-sql/pglite").PGlite | undefined;

async function getPglite(): Promise<import("@electric-sql/pglite").PGlite> {
  if (pglite) {
    return pglite;
  }
  const { PGlite } = require("@electric-sql/pglite");
  const { mkdirSync, readFileSync } = require("fs");
  const { join } = require("path");

  // On Vercel the project directory is read-only; only /tmp is writable
  // (ephemeral). For persistent data set DATABASE_URL instead.
  const defaultDir = process.env.VERCEL
    ? join("/tmp", "anomea-pglite")
    : join(process.cwd(), ".data", "pglite");
  const dataDir = process.env.PGLITE_DATA_DIR || defaultDir;
  mkdirSync(dataDir, { recursive: true });
  // A plain path makes PGLite auto-select its NodeFS filesystem adapter.
  // Under Next.js bundling, `import.meta.url` inside the package resolves to
  // a virtual /ROOT path, so preload the bundled assets (pglite.data,
  // pglite.wasm, initdb.wasm) from the real node_modules location.
  const pkgDist = join(process.cwd(), "node_modules", "@electric-sql", "pglite", "dist");
  const instance = new PGlite(dataDir, {
    fsBundle: new Blob([readFileSync(join(pkgDist, "pglite.data"))]),
    pgliteWasmModule: new WebAssembly.Module(readFileSync(join(pkgDist, "pglite.wasm"))),
    initdbWasmModule: new WebAssembly.Module(readFileSync(join(pkgDist, "initdb.wasm"))),
  });
  pglite = instance;
  await instance.waitReady;
  return instance;
}

/* ------------------------------------------------------------------ */
/* Shared API                                                         */
/* ------------------------------------------------------------------ */

export type AppDb =
  | ReturnType<typeof makePostgresDb>
  | ReturnType<typeof makePgliteDb>;

function makePostgresDb() {
  // Lazy import so the pg driver is only loaded when actually used.
  const { drizzle } = require("drizzle-orm/node-postgres");
  return drizzle(getPool(), { schema });
}

function makePgliteDb(instance: import("@electric-sql/pglite").PGlite) {
  const { drizzle } = require("drizzle-orm/pglite");
  return drizzle(instance, { schema });
}

export async function getDb(): Promise<AppDb> {
  if (usePostgres) {
    return makePostgresDb();
  }
  return makePgliteDb(await getPglite());
}

/**
 * Creates the required tables if they do not exist yet. Safe to call on
 * every request. Uses a schema valid for the active backend.
 */
const SCHEMA_DDL = `
  CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uid INTEGER,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    username_changes INTEGER NOT NULL DEFAULT 0,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  ALTER TABLE users ADD COLUMN IF NOT EXISTS uid INTEGER;
  CREATE TABLE IF NOT EXISTS invite_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    used_by UUID REFERENCES users(id),
    used_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS update_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    version TEXT,
    tag TEXT NOT NULL DEFAULT 'Новое',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS user_roles (
    user_id UUID NOT NULL REFERENCES users(id),
    role TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, role)
  );
  CREATE TABLE IF NOT EXISTS forum_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    link TEXT,
    author_id UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    author_id UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS support_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    author_id UUID REFERENCES users(id),
    body TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS user_bans (
    user_id UUID PRIMARY KEY REFERENCES users(id),
    reason TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    plan TEXT NOT NULL,
    price INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bio TEXT NOT NULL DEFAULT '',
    bio_color TEXT NOT NULL DEFAULT '#d1c9e0',
    nick_color TEXT NOT NULL DEFAULT '',
    social_link TEXT NOT NULL DEFAULT '',
    tg_link TEXT NOT NULL DEFAULT '',
    youtube_link TEXT NOT NULL DEFAULT '',
    discord_link TEXT NOT NULL DEFAULT '',
    vk_link TEXT NOT NULL DEFAULT '',
    avatar_frame TEXT NOT NULL DEFAULT 'none',
    status_text TEXT NOT NULL DEFAULT '',
    banner_dim INTEGER NOT NULL DEFAULT 30,
    nick_glow BOOLEAN NOT NULL DEFAULT FALSE,
    weather_intensity INTEGER NOT NULL DEFAULT 100,
    pet_size INTEGER NOT NULL DEFAULT 56,
    animations_off BOOLEAN NOT NULL DEFAULT FALSE,
    site_bg TEXT NOT NULL DEFAULT 'glow',
    pet_skin TEXT NOT NULL DEFAULT 'classic',
    nick_style TEXT NOT NULL DEFAULT 'default',
    cursor_glow BOOLEAN NOT NULL DEFAULT FALSE,
    font_style TEXT NOT NULL DEFAULT 'unbounded',
    accent1 TEXT NOT NULL DEFAULT '',
    accent2 TEXT NOT NULL DEFAULT '',
    bg_url TEXT,
    card_style TEXT NOT NULL DEFAULT 'default',
    ui_radius TEXT NOT NULL DEFAULT 'default',
    cursor_ring BOOLEAN NOT NULL DEFAULT FALSE,
    avatar_shape TEXT NOT NULL DEFAULT 'round',
    banner_fx TEXT NOT NULL DEFAULT 'none',
    profile_tint TEXT NOT NULL DEFAULT '',
    show_online BOOLEAN NOT NULL DEFAULT TRUE,
    hide_badges BOOLEAN NOT NULL DEFAULT FALSE,
    last_seen TIMESTAMPTZ,
    pet_active BOOLEAN NOT NULL DEFAULT TRUE,
    glow_intensity INTEGER NOT NULL DEFAULT 100,
    wall_open BOOLEAN NOT NULL DEFAULT TRUE,
    show_stats BOOLEAN NOT NULL DEFAULT TRUE,
    bg_preset TEXT NOT NULL DEFAULT 'none',
    bg_dim INTEGER NOT NULL DEFAULT 68,
    bg_blur INTEGER NOT NULL DEFAULT 0,
    banner_pos TEXT NOT NULL DEFAULT 'center',
    bio_align TEXT NOT NULL DEFAULT 'left',
    avatar_size INTEGER NOT NULL DEFAULT 128,
    pet_species TEXT NOT NULL DEFAULT 'frog',
    cursor_sparkles BOOLEAN NOT NULL DEFAULT FALSE,
    banner_blur INTEGER NOT NULL DEFAULT 0,
    avatar_url TEXT,
    banner_url TEXT,
    style TEXT NOT NULL DEFAULT 'default',
    theme TEXT NOT NULL DEFAULT 'violet',
    weather TEXT NOT NULL DEFAULT 'none',
    pet_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    online_seconds INTEGER NOT NULL DEFAULT 0,
    downloads_count INTEGER NOT NULL DEFAULT 0,
    streak_days INTEGER NOT NULL DEFAULT 0,
    last_visit_date TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS username_changes INTEGER NOT NULL DEFAULT 0;
  UPDATE profiles SET site_bg = 'glow' WHERE site_bg = 'grid';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS tg_link TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS youtube_link TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS discord_link TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS vk_link TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_frame TEXT NOT NULL DEFAULT 'none';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS status_text TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS banner_dim INTEGER NOT NULL DEFAULT 30;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nick_glow BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS weather_intensity INTEGER NOT NULL DEFAULT 100;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pet_size INTEGER NOT NULL DEFAULT 56;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS animations_off BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS site_bg TEXT NOT NULL DEFAULT 'glow';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pet_skin TEXT NOT NULL DEFAULT 'classic';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nick_style TEXT NOT NULL DEFAULT 'default';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cursor_glow BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS font_style TEXT NOT NULL DEFAULT 'unbounded';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS accent1 TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS accent2 TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bg_url TEXT;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS card_style TEXT NOT NULL DEFAULT 'default';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS ui_radius TEXT NOT NULL DEFAULT 'default';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cursor_ring BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_shape TEXT NOT NULL DEFAULT 'round';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS banner_fx TEXT NOT NULL DEFAULT 'none';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS profile_tint TEXT NOT NULL DEFAULT '';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS show_online BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS hide_badges BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pet_active BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS glow_intensity INTEGER NOT NULL DEFAULT 100;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS wall_open BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS show_stats BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bg_preset TEXT NOT NULL DEFAULT 'none';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bg_dim INTEGER NOT NULL DEFAULT 68;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bg_blur INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS banner_pos TEXT NOT NULL DEFAULT 'center';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bio_align TEXT NOT NULL DEFAULT 'left';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_size INTEGER NOT NULL DEFAULT 128;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pet_species TEXT NOT NULL DEFAULT 'frog';
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cursor_sparkles BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS banner_blur INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS downloads_count INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS streak_days INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_visit_date TEXT NOT NULL DEFAULT '';
  CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS profile_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wall_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_id UUID REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS badges (
    id TEXT PRIMARY KEY,
    emoji TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#a086ff',
    custom BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS user_badges (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    badge_id TEXT NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
    granted_at TIMESTAMP NOT NULL DEFAULT NOW(),
    granted_by UUID REFERENCES users(id),
    PRIMARY KEY (user_id, badge_id)
  );
  CREATE TABLE IF NOT EXISTS dll_releases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename TEXT NOT NULL,
    version TEXT,
    size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    data BYTEA NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS dll_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename TEXT NOT NULL,
    version TEXT,
    size INTEGER NOT NULL,
    total_chunks INTEGER NOT NULL,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS dll_upload_chunks (
    upload_id UUID NOT NULL REFERENCES dll_uploads(id),
    idx INTEGER NOT NULL,
    data BYTEA NOT NULL,
    PRIMARY KEY (upload_id, idx)
  );
  CREATE TABLE IF NOT EXISTS loader_releases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename TEXT NOT NULL,
    version TEXT,
    size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    data BYTEA NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS loader_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename TEXT NOT NULL,
    version TEXT,
    size INTEGER NOT NULL,
    total_chunks INTEGER NOT NULL,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS loader_upload_chunks (
    upload_id UUID NOT NULL REFERENCES loader_uploads(id),
    idx INTEGER NOT NULL,
    data BYTEA NOT NULL,
    PRIMARY KEY (upload_id, idx)
  );
  CREATE TABLE IF NOT EXISTS hwid_bindings (
    user_id UUID PRIMARY KEY REFERENCES users(id),
    hwid TEXT NOT NULL,
    bound_at TIMESTAMP NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMP NOT NULL DEFAULT NOW()
  );
`;

let schemaReady: Promise<void> | null = null;

/**
 * Creates tables once per process (the DDL is idempotent) and seeds the
 * starter update log. Concurrent callers share the same promise. A failed
 * attempt is retried on the next call.
 */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      if (usePostgres) {
        const client = getPool();
        await client.query(SCHEMA_DDL);
      } else {
        // PGLite is a full PostgreSQL compiled to WASM — same DDL works.
        const pg = await getPglite();
        await pg.exec(SCHEMA_DDL);
      }
      await seedDefaultUpdates();
      await seedBadgeCatalogSafe();
      await assignUserUidsSafe();
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

/**
 * Seeds a few starter update-log entries on a fresh database so the
 * cabinet never looks empty. Runs only when the table is empty.
 */
let seeded = false;
async function seedDefaultUpdates(): Promise<void> {
  if (seeded) return;
  seeded = true;
  try {
    const db = await getDb();
    const { updateLogs } = schema;
    const existing = await db.select({ id: updateLogs.id }).from(updateLogs).limit(1);
    if (existing.length > 0) return;

    const now = new Date();
    const seeds = [
      {
        title: "Добро пожаловать в новый Anomea.vip",
        description:
          "Мы полностью обновили личный кабинет: теперь здесь есть подписка, лента обновлений круга и удобная загрузка материалов. Следите за новостями — всё важное будет появляться в этом ленте.",
        version: "v2.0",
        tag: "Новое",
        createdAt: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 6),
      },
      {
        title: "Кнопка «Купить подписку»",
        description:
          "Добавлена возможность оформить подписку прямо из личного кабинета. Выберите тариф на 1, 3 или 12 месяцев — доступ продлится автоматически.",
        version: "v2.0",
        tag: "Новое",
        createdAt: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 3),
      },
      {
        title: "Улучшен дизайн и скорость",
        description:
          "Обновили оформление сайта: плавные анимации, стеклянные карточки и новый тёмный стиль. Если что-то выглядит не так — напишите нам, исправим.",
        version: "v2.1",
        tag: "Улучшение",
        createdAt: new Date(now.getTime() - 1000 * 60 * 60 * 24),
      },
    ];
    await db.insert(updateLogs).values(seeds);
  } catch (err) {
    // Seeding must never break requests — schema creation is the priority.
    console.error("seedDefaultUpdates failed:", err);
  }
}

/** Seeds the quest badge catalogue (idempotent). Never breaks schema setup. */
async function seedBadgeCatalogSafe(): Promise<void> {
  try {
    const { seedBadgeCatalog } = await import("@/lib/achievements");
    await seedBadgeCatalog(await getDb());
  } catch (err) {
    console.error("seedBadgeCatalog failed:", err);
  }
}

/**
 * Public numeric UID: 0 for the owner, 1, 2, 3… for members in registration
 * order (oldest account gets the lowest number). Existing rows without a uid
 * are filled in by created_at; assigned numbers never change.
 */
async function assignUserUidsSafe(): Promise<void> {
  try {
    await assignUserUids();
  } catch (err) {
    console.error("assignUserUids failed:", err);
  }
}

interface UidRow {
  id: string;
  username: string;
  uid: number | null;
  createdAt: unknown;
}

export async function assignUserUids(): Promise<void> {
  const ownerName = (process.env.ADMIN_USERNAME || OWNER_NAME_FALLBACK).trim().toLowerCase();
  const db = await getDb();
  const rows: UidRow[] = (await db
    .select({ id: users.id, username: users.username, uid: users.uid, createdAt: users.createdAt })
    .from(users)
    .orderBy(users.createdAt)) as UidRow[];

  // Owner always gets UID 0.
  const owner = rows.find((r) => (r.username || "").trim().toLowerCase() === ownerName);
  if (owner && owner.uid !== 0) {
    // If somebody else accidentally holds 0, free it first.
    const holder = rows.find((r) => r.uid === 0 && r.id !== owner.id);
    if (holder) {
      await db.update(users).set({ uid: null }).where(eq(users.id, holder.id));
      holder.uid = null;
    }
    await db.update(users).set({ uid: 0 }).where(eq(users.id, owner.id));
    owner.uid = 0;
  }

  const taken = new Set<number>();
  for (const r of rows) if (typeof r.uid === "number" && r.uid > 0) taken.add(r.uid);

  let next = 1;
  for (const r of rows) {
    if (r.id === owner?.id) continue;
    if (typeof r.uid === "number" && r.uid > 0) continue;
    while (taken.has(next)) next++;
    await db.update(users).set({ uid: next }).where(eq(users.id, r.id));
    taken.add(next);
    next++;
  }
}

/** Next free UID for a newly registered member (never 0 — that is the owner's). */
export async function nextUserUid(): Promise<number> {
  const db = await getDb();
  const rows = (await db.select({ uid: users.uid }).from(users)) as { uid: number | null }[];
  let max = 0;
  for (const r of rows) if (typeof r.uid === "number" && r.uid > max) max = r.uid;
  return Math.max(1, max + 1);
}

const OWNER_NAME_FALLBACK = "ShowYT";

/**
 * Ensures the admin account exists with the configured credentials
 * (ADMIN_USERNAME / ADMIN_PASSWORD, defaulting to ShowYT / ghj123).
 * Called automatically so login always works out of the box.
 */
let adminAccountCheckedAt = 0;

export async function ensureAdminAccount(force = false): Promise<void> {
  // Called on every login: the password sync costs a bcrypt compare, so skip it
  // when the account was already verified a few seconds ago by this instance.
  if (!force && Date.now() - adminAccountCheckedAt < 30_000) return;

  const adminUsername = process.env.ADMIN_USERNAME || "ShowYT";
  const adminPassword = process.env.ADMIN_PASSWORD || "ghj123";

  const db = await getDb();
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.username, adminUsername));

  if (!existing) {
    await db.insert(users).values({
      id: uuidv4(),
      uid: 0,
      username: adminUsername,
      password: await bcrypt.hash(adminPassword, 12),
      isAdmin: true,
    });
  } else {
    // Keep the owner account as admin with the configured credentials.
    if (!existing.isAdmin) {
      await db.update(users).set({ isAdmin: true }).where(eq(users.username, adminUsername));
    }
    if (existing.uid !== 0) {
      await db.update(users).set({ uid: 0 }).where(eq(users.username, adminUsername));
    }
    if (!(await bcrypt.compare(adminPassword, existing.password))) {
      await db
        .update(users)
        .set({ password: await bcrypt.hash(adminPassword, 12) })
        .where(eq(users.username, adminUsername));
    }
  }

  // Only the owner may ever hold the admin flag.
  await db
    .update(users)
    .set({ isAdmin: false })
    .where(and(eq(users.isAdmin, true), ne(users.username, adminUsername)));

  adminAccountCheckedAt = Date.now();
}
