import Link from "next/link";
import { ChevronRight, MessageCircleQuestion } from "lucide-react";
import { formatTime } from "@/lib/format";
import { formatDays } from "@/lib/leave";
import { describeDates, KIND_LABEL, STATUS_CHIP } from "@/lib/requests";
import type { RequestRow } from "@/lib/requests-server";
import { Avatar, Chip } from "./ui";

/** Compact list of requests; each row opens the request page. */
export function RequestList({ requests, showRequester = false }: { requests: RequestRow[]; showRequester?: boolean }) {
  return (
    <ul className="divide-y divide-lavender">
      {requests.map((r) => (
        <li key={r.id}>
          <Link href={`/requests/${r.id}`} className="flex items-center gap-3 py-3">
            {showRequester && r.requester && <Avatar name={r.requester.full_name} src={r.requester.photo_url} size={36} />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-graphite">
                {showRequester && r.requester ? `${r.requester.full_name} · ` : ""}
                {r.kind === "leave" && r.leave_type ? `${r.leave_type.name} leave` : KIND_LABEL[r.kind]}
              </span>
              <span className="block text-xs text-graphite/70">
                {describeDates(r.start_date, r.end_date, r.half)} ·{" "}
                {r.kind === "regularisation" ? `${formatTime(r.reg_check_in_at)} – ${formatTime(r.reg_check_out_at)}` : formatDays(Number(r.days))}
              </span>
            </span>
            {r.awaiting_reply && r.status === "pending" && (
              <MessageCircleQuestion className="size-5 text-navy" strokeWidth={2} aria-label="Question waiting" />
            )}
            <Chip tone={STATUS_CHIP[r.status].tone}>{STATUS_CHIP[r.status].label}</Chip>
            <ChevronRight className="size-4 text-navy" strokeWidth={2} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
