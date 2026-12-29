import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

export async function POST() {
  try {
    const adminUsername = process.env.ADMIN_USERNAME || "ShowYT";
    const adminPassword = process.env.ADMIN_PASSWORD || "showyt2024admin";

    // Check if admin already exists
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.username, adminUsername));

    if (existing) {
      return NextResponse.json({ message: "Admin already exists" });
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 12);

    await db.insert(users).values({
      username: adminUsername,
      password: hashedPassword,
      isAdmin: true,
    });

    return NextResponse.json({ success: true, message: "Admin created" });
  } catch (error) {
    console.error("Setup error:", error);
    return NextResponse.json({ error: "Setup failed" }, { status: 500 });
  }
}
