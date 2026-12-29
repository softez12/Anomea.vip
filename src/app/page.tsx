import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import HomeClient from "@/components/HomeClient";

export default async function HomePage() {
  const session = await getSession();
  if (session) {
    if (session.isAdmin) {
      redirect("/admin");
    } else {
      redirect("/dashboard");
    }
  }

  return <HomeClient />;
}
