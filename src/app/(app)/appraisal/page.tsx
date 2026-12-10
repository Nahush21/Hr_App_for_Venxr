import { Star } from "lucide-react";
import { NotBuilt } from "@/components/not-built";
import { PageHeader } from "@/components/ui";

export default function AppraisalPage() {
  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader eyebrow="Growth" title="Appraisal" subtitle="Goals, KPIs, and performance review cycles." />
      <NotBuilt
        icon={Star}
        title="Appraisal and goals"
        module="M8 + M9"
        points={[
          "Employee and manager align on weighted KPIs and update progress over the cycle",
          "HR opens a cycle: self-review → manager review & rating → HR finalises",
          "Private visibility: each person sees their own review; managers see their reports'",
        ]}
        note="Designed for Phase 2 — right alongside recognition badges."
      />
    </div>
  );
}
