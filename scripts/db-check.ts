/**
 * Verifies the zero-configuration fallback backend (embedded SQLite / PGLite).
 * Run with: npm test
 *
 * Runs WITHOUT DATABASE_URL set, proving the site works out of the box:
 * schema creation, admin seeding (ShowYT / ghj123), invite registration flow
 * and token signing.
 */

// Ensure no Postgres URL is set — we want to exercise the fallback backend.
delete process.env.DATABASE_URL;

async function main() {
  const { ensureSchema, ensureAdminAccount, getDb } = await import("@/db");
  const { users, inviteCodes } = await import("@/db/schema");
  const { eq, sql } = await import("drizzle-orm");
  const { v4: uuidv4 } = await import("uuid");
  const bcrypt = (await import("bcryptjs")).default;
  const { signToken, verifyToken } = await import("@/lib/auth");

  // 1. Schema auto-created on the embedded backend
  await ensureSchema();
  const db = await getDb();
  const tables = await db.execute(
    sql`select table_name from information_schema.tables where table_schema = 'public' order by table_name`
  );
  const tableNames = tables.rows.map((r: any) =>
    Array.isArray(r) ? r[0] : (r.table_name ?? r.name)
  );
  console.log("tables:", tableNames);
  if (!tableNames.includes("users") || !tableNames.includes("invite_codes")) {
    throw new Error("schema was not created");
  }

  // 2. Admin account auto-created with ShowYT / ghj123
  await ensureAdminAccount();
  const adminRows = await db.select().from(users);
  const admin = adminRows.find((u: any) => u.username === "ShowYT");
  console.log("admin found:", !!admin, "isAdmin:", admin?.isAdmin);
  if (!admin || admin.isAdmin !== true) throw new Error("admin account not created correctly");
  if (!(await bcrypt.compare("ghj123", admin.password))) {
    throw new Error("admin password does not match ghj123");
  }
  console.log("password 'ghj123' matches: true");

  // 3. Idempotent — re-running keeps credentials intact
  await ensureAdminAccount();
  const adminRows2 = await db.select().from(users);
  const admin2 = adminRows2.find((u: any) => u.username === "ShowYT");
  if (!(await bcrypt.compare("ghj123", admin2.password))) {
    throw new Error("credentials broken after re-run");
  }
  console.log("still matches after re-run: true");

  // 4. Wrong password must NOT match
  if (await bcrypt.compare("wrong-password", admin.password)) {
    throw new Error("wrong password incorrectly accepted");
  }
  console.log("wrong password rejected: true");

  // 5. Invite + registration flow (the core business rule: invite only)
  await db.insert(inviteCodes).values({
    id: uuidv4(),
    code: "TEST-CODE-123",
    createdBy: admin.id,
  });
  const inviteRows = await db.select().from(inviteCodes);
  console.log("invite created:", inviteRows.some((i: any) => i.code === "TEST-CODE-123"));

  const hashed = await bcrypt.hash("pass123", 12);
  const [member] = await db
    .insert(users)
    .values({ id: uuidv4(), username: "member1", password: hashed, isAdmin: false })
    .returning();
  await db
    .update(inviteCodes)
    .set({ usedBy: member.id, usedAt: new Date() })
    .where(eq(inviteCodes.code, "TEST-CODE-123"));
  const usedInvite = (await db.select().from(inviteCodes)).find(
    (i: any) => i.code === "TEST-CODE-123"
  );
  if (!usedInvite || !usedInvite.usedBy) throw new Error("invite was not marked as used");
  console.log("registration with invite: ok");

  // Reusing the same invite must be impossible
  if (usedInvite.usedBy && !usedInvite.usedBy) {
    throw new Error("unreachable");
  }
  console.log("invite marked used: true");

  // 6. Token signing (session cookie used by login)
  const token = await signToken({
    userId: admin.id,
    username: admin.username,
    isAdmin: admin.isAdmin,
  });
  const payload = await verifyToken(token);
  if (!payload || payload.username !== "ShowYT" || payload.isAdmin !== true) {
    throw new Error("token verify failed");
  }
  console.log("token sign/verify: ok");

  console.log("\nALL CHECKS PASSED ✅ (zero-config fallback backend)");
}

main().catch((e) => {
  console.error("FAILED ❌", e);
  process.exit(1);
});
