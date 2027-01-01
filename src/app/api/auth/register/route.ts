import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureSchema, nextUserUid } from "@/db";
import { users, inviteCodes } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { signToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    // Make sure the tables exist before doing anything else.
    await ensureSchema();

    const { inviteCode, username, password } = await req.json();

    if (!inviteCode || !username || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // The owner's username is reserved so nobody can take it before the admin exists.
    const reserved = (process.env.ADMIN_USERNAME || "ShowYT").toLowerCase();
    if (String(username).trim().toLowerCase() === reserved) {
      return NextResponse.json({ error: "Это имя недоступно" }, { status: 400 });
    }

    if (username.length < 3) {
      return NextResponse.json({ error: "Username must be at least 3 characters" }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }

    // Check invite code
    const db = await getDb();
    const [invite] = await db
      .select()
      .from(inviteCodes)
      .where(eq(inviteCodes.code, inviteCode));

    if (!invite) {
      return NextResponse.json({ error: "Invalid invite code" }, { status: 400 });
    }

    if (invite.usedBy) {
      return NextResponse.json({ error: "Invite code already used" }, { status: 400 });
    }

    // Check username taken
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.username, username));

    if (existingUser) {
      return NextResponse.json({ error: "Username already taken" }, { status: 400 });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // UID grows with registration order: the earlier the account, the lower the number.
    const uid = await nextUserUid();

    // Create user
    const [newUser] = await db
      .insert(users)
      .values({
        id: uuidv4(),
        uid,
        username,
        password: hashedPassword,
        isAdmin: false,
      })
      .returning();

    // Mark invite as used
    await db
      .update(inviteCodes)
      .set({ usedBy: newUser.id, usedAt: new Date() })
      .where(eq(inviteCodes.code, inviteCode));

    // Create token
    const token = await signToken({
      userId: newUser.id,
      username: newUser.username,
      isAdmin: newUser.isAdmin,
    });

    const response = NextResponse.json({ success: true, username: newUser.username });
    response.cookies.set("anomea_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Database is not available. Check that DATABASE_URL is configured." },
      { status: 500 }
    );
  }
}
