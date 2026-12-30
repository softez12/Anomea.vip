import type { JWTPayload } from "@/lib/auth";
import { isOwner } from "@/lib/auth";

/** Only the owner (ShowYT) and beta testers can read and manage support tickets. */
export function canManageTickets(session: JWTPayload | null, roles: string[]): boolean {
  return isOwner(session) || roles.includes("beta");
}
