import { getSession, isOwner } from "@/lib/auth";
import { redirect } from "next/navigation";
import AdminClient from "@/components/AdminClient";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (!isOwner(session)) {
    redirect("/dashboard");
  }

  return <AdminClient username={session.username} />;
}
