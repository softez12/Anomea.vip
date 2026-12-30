import { NextResponse } from "next/server";
import { ensureSchema, ensureAdminAccount } from "@/db";

export async function POST() {
  try {
    await ensureSchema();
    await ensureAdminAccount();

    const adminUsername = process.env.ADMIN_USERNAME || "ShowYT";
    return NextResponse.json({
      success: true,
      message: "Admin account is ready",
      username: adminUsername,
    });
  } catch (error) {
    console.error("Setup error:", error);
    return NextResponse.json(
      { error: "Setup failed: DATABASE_URL is not reachable" },
      { status: 500 }
    );
  }
}
