import { LogOut } from "lucide-react";
import { LocationConsentCard } from "@/components/location-consent";
import { ProfileView } from "@/components/profile/profile-view";
import { Button } from "@/components/ui";
import { getProfile } from "@/lib/people";
import { requireEmployee } from "@/lib/session";

export default async function MePage() {
  const me = await requireEmployee();
  const profile = await getProfile(me.id);

  return (
    <div className="flex flex-col gap-4">
      {profile && <ProfileView {...profile} />}
      <LocationConsentCard consentAt={me.location_consent_at} />
      <form action="/auth/signout" method="post">
        <Button variant="secondary" className="w-full">
          <LogOut className="size-5" strokeWidth={2} /> Sign out
        </Button>
      </form>
    </div>
  );
}
