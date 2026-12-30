import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { isUserBanned } from "@/lib/bans";

const JWT_SECRET = process.env.JWT_SECRET || "anomea-fallback-secret";
const secret = new TextEncoder().encode(JWT_SECRET);

export interface JWTPayload {
  userId: string;
  username: string;
  isAdmin: boolean;
}

export async function signToken(payload: JWTPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<JWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("anomea_token")?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  // A banned account loses access immediately, even with a valid token.
  if (await isUserBanned(payload.userId)) return null;
  return payload;
}

/** The only account allowed to run admin actions (grants, updates, invites). */
export const OWNER_USERNAME = process.env.ADMIN_USERNAME || "ShowYT";

/** True only for a valid session of the owner account (ShowYT). */
export function isOwner(session: JWTPayload | null | undefined): boolean {
  return Boolean(session && session.isAdmin && session.username === OWNER_USERNAME);
}
