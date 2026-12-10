import { Star } from "lucide-react";
import { NotBuilt } from "@/components/not-built";
import { PageHeader } from "@/components/ui";

export default function AppraisalPage() {
  return (
    <>
      <PageHeader title="Appraisal" subtitle="Goals, check-ins and the review cycle" />
      <NotBuilt
        icon={Star}
        title="Appraisal and goals"
        module="M8 + M9"
        points={[
          "Employee and manager agree goals / KPIs with weightage, and update progress",
          "HR runs a cycle: self-review → manager review and rating → HR closes it",
          "Each person sees only their own appraisal; managers see their reports'",
        ]}
        note="Designed only for Friday (decision log #10): first phase after go-live."
      />
    </>
  );
}
