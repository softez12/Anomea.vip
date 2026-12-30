import { getSession, isOwner } from "@/lib/auth";
import { redirect } from "next/navigation";
import DashboardClient from "@/components/DashboardClient";

// The cabinet is open to every logged-in account, including the admin
// (who can also reach the admin panel from here).
export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }

  return <DashboardClient username={session.username} isAdmin={isOwner(session)} />;
}
