import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import DashboardClient from "@/components/DashboardClient";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.isAdmin) {
    redirect("/admin");
  }

  return <DashboardClient username={session.username} />;
}
