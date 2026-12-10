import { MapPin } from "lucide-react";
import { ComingSoon, PageHeader } from "@/components/ui";

export default function AttendancePage() {
  return (
    <>
      <PageHeader title="Attendance" subtitle="Check in at the office and track minutes worked" />
      <ComingSoon icon={MapPin} title="GPS check-in" step={2}>
        Check in inside the office geofence, check out anywhere, and see your hours live. Location is read only when you tap, after you consent.
      </ComingSoon>
    </>
  );
}
