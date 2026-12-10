import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Avatar, Card, Chip, Field } from "@/components/ui";
import { formatDate, formatTime } from "@/lib/format";
import { formatDays } from "@/lib/leave";
import { describeDates, KIND_LABEL, STATUS_CHIP } from "@/lib/requests";
import { getRequest } from "@/lib/requests-server";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { RequestActions } from "./request-actions";

// Where the requester came from, per kind of request.
const BACK = {
  leave: { href: "/leave", label: "Leave" },
  wfh: { href: "/wfh", label: "Work from home" },
  regularisation: { href: "/attendance", label: "Attendance" },
} as const;

type AlsoAway = { requester_name: string; kind: "leave" | "wfh"; status: string; start_date: string; end_date: string; half: "first" | "second" | null };

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, data] = await Promise.all([requireEmployee(), getRequest(id)]);
  if (!data) notFound();
  const { request: r, messages, canDecide } = data;

  const isRequester = r.requester_id === me.id;
  const requesterName = r.requester?.full_name ?? "Someone";
  const firstName = requesterName.split(" ")[0];
  const title = r.kind === "leave" && r.leave_type ? `${r.leave_type.name} leave` : KIND_LABEL[r.kind];
  const hasQuestion = messages.some((m) => m.author_id !== r.requester_id);

  let alsoAway: AlsoAway[] = [];
  if (canDecide) {
    const supabase = await createClient();
    alsoAway = ((await supabase.rpc("also_away", { p_request_id: id })).data ?? []) as AlsoAway[];
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href={isRequester ? BACK[r.kind].href : "/approvals"} className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> {isRequester ? BACK[r.kind].label : "Approvals"}
      </Link>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar name={requesterName} src={r.requester?.photo_url} />
            <div>
              <h1 className="text-xl font-bold">{title}</h1>
              <p className="text-sm text-graphite/70">{isRequester ? "Your request" : requesterName}</p>
            </div>
          </div>
          <Chip tone={STATUS_CHIP[r.status].tone}>{STATUS_CHIP[r.status].label}</Chip>
        </div>
        <dl className="mt-3">
          <Field label="Dates" value={describeDates(r.start_date, r.end_date, r.half)} />
          {r.kind === "regularisation" ? (
            <Field label="Actual times" value={`${formatTime(r.reg_check_in_at)} – ${formatTime(r.reg_check_out_at)}`} />
          ) : (
            <Field label="Days" value={formatDays(Number(r.days))} />
          )}
          <Field label="Reason" value={r.reason} />
          <Field label="Asked on" value={`${formatDate(r.created_at)}, ${formatTime(r.created_at)}`} />
          {r.decider && <Field label={r.status === "approved" ? "Approved by" : "Decided by"} value={r.decider.full_name} />}
          {r.decision_comment && <Field label="Comment" value={r.decision_comment} />}
        </dl>
      </Card>

      {messages.length > 0 && (
        <Card>
          <h2 className="mb-2 font-bold">Conversation</h2>
          <ul className="flex flex-col gap-2">
            {messages.map((m) => {
              const mine = m.author_id === me.id;
              return (
                <li key={m.id} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${mine ? "self-end bg-navy text-white" : "self-start bg-lavender text-graphite"}`}>
                  <span className={`block text-xs ${mine ? "text-sky" : "text-graphite/70"}`}>
                    {mine ? "You" : (m.author?.full_name ?? "Someone")} · {formatTime(m.created_at)}
                  </span>
                  {m.body}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {canDecide && alsoAway.length > 0 && (
        <Card>
          <h2 className="font-bold">Also away from {firstName}&apos;s team</h2>
          <ul className="mt-1 divide-y divide-lavender text-sm">
            {alsoAway.map((a, i) => (
              <li key={i} className="flex justify-between gap-3 py-2">
                <span>{a.requester_name}</span>
                <span className="text-graphite/70">
                  {a.kind === "wfh" ? "WFH" : "Leave"} · {describeDates(a.start_date, a.end_date, a.half)} · {a.status}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {r.status === "pending" && (isRequester || canDecide) && (
        <Card>
          {r.awaiting_reply && (
            <p className="mb-3 rounded-2xl bg-amber/25 px-4 py-3 text-sm text-[#7a5a00]">
              {isRequester ? "Your manager asked a question. Reply below." : `Waiting for ${firstName} to reply.`}
            </p>
          )}
          <RequestActions requestId={r.id} firstName={firstName} role={isRequester ? "requester" : "approver"} hasQuestion={hasQuestion} />
        </Card>
      )}
    </div>
  );
}
