import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema, ensureAdminAccount } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/auth";
import { isUserBanned } from "@/lib/bans";
import { bindOrVerifyHwid, HWID_MISMATCH_MESSAGE } from "@/lib/hwid";

export async function POST(req: NextRequest) {
  try {
    // Auto-initialize the database schema and admin account on first use,
    // so login works out of the box without a manual setup step.
    await ensureSchema();
    await ensureAdminAccount();

    const { username, password, hwid } = await req.json();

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

    // HWID binding: the desktop loader sends `hwid`, the website login does
    // not (so the cabinet stays reachable from any browser to reset it).
    if (hwid !== undefined && hwid !== null && String(hwid).trim() !== "") {
      const bind = await bindOrVerifyHwid(db, user.id, hwid);
      if (!bind.ok) {
        if (bind.reason === "mismatch") {
          return NextResponse.json(
            { error: HWID_MISMATCH_MESSAGE, code: "HWID_MISMATCH" },
            { status: 403 }
          );
        }
        return NextResponse.json(
          { error: "Некорректный HWID", code: "HWID_INVALID" },
          { status: 400 }
        );
      }
    }

    // Create token
    const token = await signToken({
      userId: user.id,
      username: user.username,
      isAdmin: user.isAdmin,
    });

    // `token` is returned for API clients such as the desktop loader, which
    // authenticate with `Authorization: Bearer <token>`; browsers still use
    // the httpOnly cookie set below.
    const response = NextResponse.json({ 
      success: true, 
      username: user.username,
      isAdmin: user.isAdmin,
      token,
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
