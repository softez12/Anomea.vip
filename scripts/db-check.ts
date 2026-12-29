/**
 * Checks the database initialization and admin-account logic against an
 * in-memory Postgres (pg-mem). Run with: npm test
 *
 * Note: pg-mem implements only a subset of Postgres SQL, so the full API
 * routes (which use drizzle-generated queries) are exercised against a real
 * database; here we verify schema creation, admin seeding, and the password
 * verification logic that login relies on.
 */
import { newDb, DataType } from "pg-mem";

// Inject an in-memory Postgres (pg-mem) into the pool hook used by src/db.
const mem = newDb();

// pg-mem does not implement gen_random_uuid() natively.
mem.public.registerFunction({
  name: "gen_random_uuid",
  returns: DataType.uuid,
  implementation: () => crypto.randomUUID(),
});

const { Pool: MemPg } = mem.adapters.createPg();

// drizzle maps rows by column index (real `pg` returns arrays); pg-mem returns
// objects — convert them back to positional arrays. Also strips query config
// options pg-mem does not support.
class PoolShim {
  constructor(private readonly inner: any) {}
  query(q: any, values?: any, callback?: any) {
    if (q && typeof q === "object" && (q.types || q.rowMode)) {
      q = { ...q, types: undefined, rowMode: undefined };
    }
    return Promise.resolve(this.inner.query(q, values, callback)).then(
      (result: any) => {
        if (result && Array.isArray(result.rows) && result.rows.length > 0) {
          const cols = Object.keys(result.rows[0]);
          result.rows = result.rows.map((r: any) => cols.map((c: string) => r[c]));
        }
        return result;
      }
    );
  }
  connect() {
    return this.inner.connect();
  }
  release() {}
  end() {
    return this.inner.end();
  }
  on() {}
  once() {}
  removeListener() {}
}

(globalThis as unknown as { __arenaNextJsPostgresqlPool: unknown }).__arenaNextJsPostgresqlPool =
  new PoolShim(new MemPg());

process.env.DATABASE_URL = "postgres://test:test@127.0.0.1:5432/testdb";

async function main() {
  const { ensureSchema, ensureAdminAccount, getDb } = await import("@/db");
  const bcrypt = (await import("bcryptjs")).default;

  const client = getDb().$client ?? getDb();
  const raw = (sqlText: string) => client.query(sqlText);

  // 1. Schema auto-created
  await ensureSchema();
  const tables = await raw(
    "select table_name from information_schema.tables where table_schema = 'public' order by table_name"
  );
  const tableNames = tables.rows.map((r: any[]) => r[0]);
  console.log("tables:", tableNames);
  if (!tableNames.includes("users") || !tableNames.includes("invite_codes")) {
    throw new Error("schema was not created");
  }

  // 2. Admin account auto-created with ShowYT / ghj123
  await ensureAdminAccount();
  const adminRow = await raw("select username, password, is_admin, id from users where username = 'ShowYT'");
  const a = adminRow.rows[0];
  const admin = { username: a[0], password: a[1], isAdmin: a[2], id: a[3] };
  console.log("admin found:", !!admin, "isAdmin:", admin.isAdmin);
  if (!admin || admin.isAdmin !== true) throw new Error("admin account not created correctly");
  if (!(await bcrypt.compare("ghj123", admin.password))) {
    throw new Error("admin password does not match ghj123");
  }
  console.log("password 'ghj123' matches: true");

  // 3. Idempotent — re-running keeps the account and credentials intact
  await ensureAdminAccount();
  const adminRow2 = await raw("select password from users where username = 'ShowYT'");
  if (!(await bcrypt.compare("ghj123", adminRow2.rows[0][0]))) {
    throw new Error("credentials broken after re-run");
  }
  console.log("still matches after re-run: true");

  // 4. Wrong password must NOT match
  if (await bcrypt.compare("wrong-password", admin.password)) {
    throw new Error("wrong password incorrectly accepted");
  }
  console.log("wrong password rejected: true");

  // 5. Token signing works (what login sets as the session cookie)
  const { signToken, verifyToken } = await import("@/lib/auth");
  const token = await signToken({ userId: admin.id, username: admin.username, isAdmin: admin.isAdmin });
  const payload = await verifyToken(token);
  if (!payload || payload.username !== "ShowYT" || payload.isAdmin !== true) {
    throw new Error("token verify failed");
  }
  console.log("token sign/verify: ok");

  console.log("\nALL CHECKS PASSED ✅");
}

main().catch((e) => {
  console.error("FAILED ❌", e);
  process.exit(1);
});
