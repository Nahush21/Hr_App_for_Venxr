import { MessagesSquare } from "lucide-react";
import Link from "next/link";
import { NotBuilt } from "@/components/not-built";
import { Card, PageHeader } from "@/components/ui";

export default function ChatsPage() {
  return (
    <>
      <PageHeader title="Chats" subtitle="Talk to colleagues and HR" />
      <Card className="mb-4 text-sm text-graphite/80">
        Questions about a leave or WFH request already happen in the app: open the request and use its conversation.{" "}
        <Link href="/requests" className="font-medium text-navy underline">
          Go to Requests
        </Link>
      </Card>
      <NotBuilt
        icon={MessagesSquare}
        title="Chats"
        module="New"
        points={["One-to-one messages between colleagues", "A channel to ask HR questions"]}
        note="Not part of the brief's nine modules. Needs a product decision (scope, moderation, data retention) before it's built."
      />
    </>
  );
}
