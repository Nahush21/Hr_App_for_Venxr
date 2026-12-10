import { Receipt } from "lucide-react";
import { NotBuilt } from "@/components/not-built";
import { RequestsTabs } from "@/components/requests-tabs";
import { PageHeader } from "@/components/ui";
import { getFeatureFlags } from "@/lib/features";
import { requireEmployee } from "@/lib/session";

export default async function ExpensesPage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  return (
    <>
      <PageHeader title="Requests" subtitle="Leave, work from home and expenses" />
      <RequestsTabs current="expenses" flags={flags} role={me.role} />
      <NotBuilt
        icon={Receipt}
        title="Expense claims"
        module="M5"
        points={[
          "Claim travel, client meetings and small purchases: category, amount, date, description and a receipt photo",
          "Your manager approves, then HR / Finance marks it paid",
          "Track it: Submitted → Approved → Paid (or Rejected with a reason)",
          "HR sees every claim by month and status, and exports to CSV",
        ]}
        note="Designed only for Friday (PRD §4, decision log #1): it needs receipt uploads and a finance step, too much to test well before go-live."
      />
    </>
  );
}
