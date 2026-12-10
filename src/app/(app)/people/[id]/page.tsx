import { notFound } from "next/navigation";
import { ProfileView } from "@/components/profile/profile-view";
import { getProfile } from "@/lib/people";

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile(id);
  if (!profile) notFound();
  return <ProfileView {...profile} />;
}
