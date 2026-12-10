import { MapPin } from "lucide-react";
import { ComingSoon, PageHeader } from "@/components/ui";
import { requireFeature } from "@/lib/guards";

export default async function AttendancePage() {
  await requireFeature("attendance");
  return (
    <>
      <PageHeader title="Attendance" subtitle="Check in at the office and track minutes worked" />
      <ComingSoon icon={MapPin} title="GPS check-in" slice="S2">
        Check in inside the office geofence, check out anywhere, and see your hours live. Location is read only when you tap, after you consent.
      </ComingSoon>
    </>
  );
}
