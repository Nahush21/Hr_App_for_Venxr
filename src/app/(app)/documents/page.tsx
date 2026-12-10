import { FileText } from "lucide-react";
import { NotBuilt } from "@/components/not-built";
import { PageHeader } from "@/components/ui";

export default function DocumentsPage() {
  return (
    <>
      <PageHeader title="Documents" subtitle="Leave policy, WFH policy, code of conduct and other HR documents" />
      <NotBuilt
        icon={FileText}
        title="Policy centre"
        module="M6"
        points={[
          "HR uploads PDFs with a title, category and effective date",
          "Everyone browses, searches and reads them in the app",
          "A new upload replaces the current version; older versions stay available",
        ]}
        note="P1: built only if all must-ship features are green by Fri 10:00 (PRD §4)."
      />
    </>
  );
}
