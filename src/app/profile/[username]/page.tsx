import { getSession } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { getDb, ensureSchema } from "@/db";
import { getPublicProfile, getWall } from "@/lib/profile";
import ProfileView from "@/components/ProfileView";

// Public (to members) profile page: /profile/<username>
export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  const { username } = await params;

  await ensureSchema();
  const db = await getDb();
  const pub = await getPublicProfile(db, username);
  if (!pub) notFound();

  const wall = await getWall(db, pub.user.id, session);
  return <ProfileView data={{ ...pub, isMe: pub.user.id === session.userId, wall }} />;
}
