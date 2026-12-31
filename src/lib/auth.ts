import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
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

/**
 * Session token from the request: the desktop loader sends
 * `Authorization: Bearer <token>`, browsers use the `anomea_token` cookie.
 */
async function readToken(): Promise<string | null> {
  try {
    const h = await headers();
    const auth = h.get("authorization");
    if (auth && auth.toLowerCase().startsWith("bearer ")) {
      const bearer = auth.slice(7).trim();
      if (bearer) return bearer;
    }
  } catch {
    // headers() is unavailable outside a request scope; fall back to cookies.
  }
  const cookieStore = await cookies();
  return cookieStore.get("anomea_token")?.value ?? null;
}

export async function getSession(): Promise<JWTPayload | null> {
  const token = await readToken();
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
  // Case-insensitive: ADMIN_USERNAME may be set with different casing
  // (e.g. "showyt") than the username stored in the token ("ShowYT").
  return Boolean(
    session &&
      session.isAdmin &&
      session.username.trim().toLowerCase() === OWNER_USERNAME.trim().toLowerCase()
  );
}
