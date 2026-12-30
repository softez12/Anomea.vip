import { eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import { userRoles } from "@/db/schema";
import type { JWTPayload } from "@/lib/auth";
import { isOwner } from "@/lib/auth";

/** Roles the owner can hand out. "member" is implicit, "owner" is ShowYT only. */
export const ASSIGNABLE_ROLES = ["media", "beta"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const ROLE_LABELS: Record<string, string> = {
  owner: "Овнер",
  media: "Медиа",
  beta: "Бета тестер",
  member: "Участник",
};

export const FORUM_KINDS = ["kfg", "media", "news"] as const;
export type ForumKind = (typeof FORUM_KINDS)[number];

export function isAssignableRole(role: string): role is AssignableRole {
  return (ASSIGNABLE_ROLES as readonly string[]).includes(role);
}

/** Extra roles of a user (without the implicit "member"/"owner"). */
export async function getUserRoles(db: AppDb, userId: string): Promise<string[]> {
  const rows = await db.select().from(userRoles).where(eq(userRoles.userId, userId));
  return rows.map((r: { role: string }) => r.role);
}

/** Full role list for display: owner / member / media / beta. */
export function displayRoles(session: JWTPayload | null, extra: string[]): string[] {
  const list: string[] = [];
  if (isOwner(session)) list.push("owner");
  else list.push("member");
  for (const r of extra) if (!list.includes(r)) list.push(r);
  return list;
}

/** Who may publish in each forum section. Enforced on the server. */
export function canPost(kind: ForumKind, session: JWTPayload | null, extra: string[]): boolean {
  if (!session) return false;
  switch (kind) {
    case "kfg":
      return true; // everyone can add a config link
    case "media":
      return isOwner(session) || extra.includes("media");
    case "news":
      return isOwner(session);
  }
}

