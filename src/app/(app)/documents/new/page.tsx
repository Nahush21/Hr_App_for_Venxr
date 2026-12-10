import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { PolicyForm } from "../policy-form";

export default async function NewPolicyPage() {
  const me = await requireEmployee();
  if (!can(me.role, "publishPolicies")) redirect("/documents");

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      <Link href="/documents" className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> Documents
      </Link>
      <PageHeader eyebrow="HR" title="Publish a policy" subtitle="Everyone can read it in Documents as soon as it's published." />
      <Card>
        <PolicyForm />
      </Card>
    </div>
  );
}
