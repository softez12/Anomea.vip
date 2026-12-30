import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema, ensureAdminAccount } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/auth";
import { isUserBanned } from "@/lib/bans";

export async function POST(req: NextRequest) {
  try {
    // Auto-initialize the database schema and admin account on first use,
    // so login works out of the box without a manual setup step.
    await ensureSchema();
    await ensureAdminAccount();

    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // Find user
    const db = await getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username));

    if (!user) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    if (await isUserBanned(user.id)) {
      return NextResponse.json({ error: "Аккаунт заблокирован владельцем" }, { status: 403 });
    }

    // Create token
    const token = await signToken({
      userId: user.id,
      username: user.username,
      isAdmin: user.isAdmin,
    });

    const response = NextResponse.json({ 
      success: true, 
      username: user.username,
      isAdmin: user.isAdmin 
    });
    
    response.cookies.set("anomea_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    const detail = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        error: "Database is not available. Check that DATABASE_URL is configured.",
        detail: process.env.NODE_ENV !== "production" ? detail : undefined,
      },
      { status: 500 }
    );
  }
}
