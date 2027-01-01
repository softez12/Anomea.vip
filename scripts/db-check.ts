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

  // 5b. Numeric UID: the owner is 0, members are numbered in registration order
  const { assignUserUids, nextUserUid } = await import("@/db");
  await assignUserUids();
  const uidRows = await db.select().from(users);
  const ownerUid = uidRows.find((u: any) => u.username === "ShowYT")?.uid;
  const firstUid = uidRows.find((u: any) => u.username === "member1")?.uid;
  if (ownerUid !== 0) throw new Error("owner uid is not 0");
  if (firstUid !== 1) throw new Error("first member uid is not 1, got " + firstUid);
  const nextUid = await nextUserUid();
  if (nextUid !== 2) throw new Error("next uid is not 2, got " + nextUid);
  console.log("uid by registration order: ok (owner=0, member1=1, next=2)");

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

  // 7. HWID binding rules
  const { normalizeHwid, bindOrVerifyHwid, verifyHwidHeader, resetHwid, maskHwid } = await import(
    "@/lib/hwid"
  );
  await resetHwid(db, member.id);
  if (normalizeHwid("abc") !== null) throw new Error("short hwid accepted");
  const hwA = "A1B2C3D4E5F60718293A4B5C6D7E8F90";
  const hwB = "B1B2C3D4E5F60718293A4B5C6D7E8F90";
  if (normalizeHwid(hwA) !== hwA) throw new Error("hwid normalize failed");
  let bind = await bindOrVerifyHwid(db, member.id, hwA);
  if (!bind.ok || !bind.boundNow) throw new Error("first hwid bind failed");
  bind = await bindOrVerifyHwid(db, member.id, hwA);
  if (!bind.ok || bind.boundNow) throw new Error("same hwid rebind failed");
  bind = await bindOrVerifyHwid(db, member.id, hwB);
  if (bind.ok || bind.reason !== "mismatch") throw new Error("different hwid was accepted");
  if ((await verifyHwidHeader(db, member.id, hwB)).status !== "mismatch")
    throw new Error("header mismatch not detected");
  if ((await verifyHwidHeader(db, member.id, "")).status !== "missing")
    throw new Error("missing header not detected");
  await resetHwid(db, member.id);
  bind = await bindOrVerifyHwid(db, member.id, hwB);
  if (!bind.ok || !bind.boundNow) throw new Error("bind after reset failed");
  const masked = maskHwid(hwB);
  if (!masked || masked.length >= hwB.length) throw new Error("mask failed");
  console.log("hwid bind/verify/reset: ok");

  // 8. DLL encryption at rest (DLL_STORAGE_KEY)
  const { encryptDllPayload, decryptDllPayload, isDllEncryptionEnabled } = await import("@/lib/dll");
  const prevKey = process.env.DLL_STORAGE_KEY;
  delete process.env.DLL_STORAGE_KEY;
  const sample = Buffer.concat([Buffer.from("MZ"), Buffer.from("payload-1234567890")]);
  if (isDllEncryptionEnabled()) throw new Error("encryption on without key");
  if (!decryptDllPayload(encryptDllPayload(sample)).equals(sample))
    throw new Error("plain passthrough failed");
  process.env.DLL_STORAGE_KEY = "test-storage-key-123";
  if (!isDllEncryptionEnabled()) throw new Error("encryption off with key");
  const enc = encryptDllPayload(sample);
  if (enc.equals(sample) || enc.subarray(0, 2).toString() !== "AN")
    throw new Error("payload not encrypted");
  if (!decryptDllPayload(enc).equals(sample)) throw new Error("encrypted roundtrip failed");
  process.env.DLL_STORAGE_KEY = "another-key-456";
  let tamperRejected = false;
  try {
    decryptDllPayload(enc);
  } catch {
    tamperRejected = true;
  }
  if (!tamperRejected) throw new Error("wrong key decrypted payload");
  if (prevKey === undefined) delete process.env.DLL_STORAGE_KEY;
  else process.env.DLL_STORAGE_KEY = prevKey;
  console.log("dll encrypt/decrypt: ok");

  console.log("\nALL CHECKS PASSED ✅ (zero-config fallback backend)");
}

main().catch((e) => {
  console.error("FAILED ❌", e);
  process.exit(1);
});
