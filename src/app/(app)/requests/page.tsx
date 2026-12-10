import { CalendarDays, House } from "lucide-react";
import { ComingSoon, PageHeader } from "@/components/ui";
import { requireFeature } from "@/lib/guards";

export default async function RequestsPage() {
  await requireFeature("leave", "wfh");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Requests" subtitle="Leave and work-from-home" />
      <ComingSoon icon={CalendarDays} title="Leave" slice="S4">
        Apply for full or half days, see your balances, and get your manager&apos;s decision in the app.
      </ComingSoon>
      <ComingSoon icon={House} title="Work from home" slice="S5">
        Request WFH days. Approved days let you check in from anywhere.
      </ComingSoon>
    </div>
  );
}
