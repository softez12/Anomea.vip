import { getSession, isOwner } from "@/lib/auth";
import { redirect } from "next/navigation";
import DashboardClient from "@/components/DashboardClient";
import { getDb, ensureSchema } from "@/db";
import { getUserRoles } from "@/lib/roles";
import { canManageTickets } from "@/lib/support";

// The cabinet is open to every logged-in account, including the admin
// (who can also reach the admin panel from here).
export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }

  // Ticket-management rights are resolved on the server so beta testers and
  // the owner see the ticket list immediately — no race with the client-side
  // /api/auth/me fetch. Best-effort: the client re-checks via /api/auth/me
  // and the support API itself is the final authority.
  let manageTickets = isOwner(session);
  if (!manageTickets) {
    try {
      await ensureSchema();
      const db = await getDb();
      manageTickets = canManageTickets(session, await getUserRoles(db, session.userId));
    } catch {
      manageTickets = false;
    }
  }

  return (
    <DashboardClient
      username={session.username}
      isAdmin={isOwner(session)}
      canManageTickets={manageTickets}
    />
  );
}
