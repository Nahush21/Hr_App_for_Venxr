import { FileText } from "lucide-react";
import { NotBuilt } from "@/components/not-built";
import { PageHeader } from "@/components/ui";

export default function DocumentsPage() {
  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader eyebrow="Library" title="Documents" subtitle="Leave policy, WFH policy, code of conduct, and HR handbooks." />
      <NotBuilt
        icon={FileText}
        title="Policy centre"
        module="M6"
        points={[
          "HR publishes PDF policies with a title, category, and effective date",
          "Everyone browses, searches, and reads documents directly in the app",
          "New uploads update the active version while keeping older versions accessible",
        ]}
        note="Scheduled right after core attendance and leave stabilise."
      />
    </div>
  );
}
