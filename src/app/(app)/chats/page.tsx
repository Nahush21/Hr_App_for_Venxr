import { MessagesSquare } from "lucide-react";
import Link from "next/link";
import { NotBuilt } from "@/components/not-built";
import { Card, PageHeader } from "@/components/ui";

export default function ChatsPage() {
  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader eyebrow="Communication" title="Chats" subtitle="Talk to colleagues and HR in one place." />
      <Card className="flex flex-wrap items-center justify-between gap-3 bg-lavender/40 py-4 text-sm text-graphite/80">
        <span>Need to clarify a leave or WFH request? Open the request and reply directly in its thread.</span>
        <Link href="/requests" className="rounded-full bg-navy px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-navy/90">
          Go to Requests
        </Link>
      </Card>
      <NotBuilt
        icon={MessagesSquare}
        title="Chats"
        module="Future"
        points={["One-to-one messages between colleagues", "Dedicated channel for HR questions"]}
        note="Planned after core HR workflows and policy centre."
      />
    </div>
  );
}
