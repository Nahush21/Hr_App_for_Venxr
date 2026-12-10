import { notFound } from "next/navigation";
import { ProfileView } from "@/components/profile/profile-view";
import { getProfile } from "@/lib/people";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { ResetPasswordCard } from "./reset-password";

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, profile] = await Promise.all([requireEmployee(), getProfile(id)]);
  if (!profile) notFound();

  const { person } = profile;
  const canReset =
    can(me.role, "manageEmployees") && person.id !== me.id && (person.role !== "super_admin" || me.role === "super_admin");

  return (
    <div className="flex flex-col gap-4">
      <ProfileView {...profile} />
      {canReset && <ResetPasswordCard employeeId={person.id} firstName={person.full_name.split(" ")[0]} />}
    </div>
  );
}
