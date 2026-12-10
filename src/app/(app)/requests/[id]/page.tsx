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
  const byHr = Boolean(r.created_by && r.created_by !== r.requester_id);

  let alsoAway: AlsoAway[] = [];
  if (canDecide) {
    const supabase = await createClient();
    alsoAway = ((await supabase.rpc("also_away", { p_request_id: id })).data ?? []) as AlsoAway[];
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <Link
        href={isRequester ? BACK[r.kind].href : "/approvals"}
        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/50"
      >
        <ChevronLeft className="size-3.5" strokeWidth={2.2} /> {isRequester ? BACK[r.kind].label : "Approvals"}
      </Link>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Card>
            <div className="flex items-start justify-between gap-3 border-b border-lavender/80 pb-4">
              <div className="flex items-center gap-3.5">
                <Avatar name={requesterName} src={r.requester?.photo_url} size={46} />
                <div>
                  <h1 className="text-xl font-bold tracking-tight">{byHr ? "Attendance correction" : title}</h1>
                  <p className="text-xs font-medium text-graphite/60">{isRequester ? "Your request" : requesterName}</p>
                </div>
              </div>
              <Chip tone={STATUS_CHIP[r.status].tone} dot>
                {STATUS_CHIP[r.status].label}
              </Chip>
            </div>
            <dl className="mt-2">
              <Field label="Dates" value={describeDates(r.start_date, r.end_date, r.half)} />
              {r.kind === "regularisation" ? (
                <Field label="Actual times" value={`${formatTime(r.reg_check_in_at)} – ${formatTime(r.reg_check_out_at)}`} />
              ) : (
                <Field label="Duration" value={formatDays(Number(r.days))} />
              )}
              <Field label="Reason" value={r.reason} />
              <Field label={byHr ? "Corrected" : "Submitted"} value={`${formatDate(r.created_at)}, ${formatTime(r.created_at)}`} />
              {r.decider && (
                <Field label={byHr ? "Corrected by" : r.status === "approved" ? "Approved by" : "Decided by"} value={r.decider.full_name} />
              )}
              {r.decision_comment && <Field label="Decision note" value={r.decision_comment} />}
            </dl>
          </Card>

          {canDecide && alsoAway.length > 0 && (
            <Card>
              <h2 className="mb-2 text-sm font-bold">Also away from {firstName}&apos;s team</h2>
              <ul className="divide-y divide-lavender/75 text-xs">
                {alsoAway.map((a, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="font-semibold text-navy">{a.requester_name}</span>
                    <span className="text-graphite/65">
                      {a.kind === "wfh" ? "WFH" : "Leave"} · {describeDates(a.start_date, a.end_date, a.half)} · {a.status}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          {messages.length > 0 && (
            <Card>
              <h2 className="mb-3 text-base font-bold">Conversation</h2>
              <ul className="flex flex-col gap-2.5">
                {messages.map((m) => {
                  const mine = m.author_id === me.id;
                  return (
                    <li
                      key={m.id}
                      className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm ${
                        mine ? "self-end bg-navy text-white" : "self-start bg-arctic text-graphite ring-1 ring-lavender"
                      }`}
                    >
                      <span className={`mb-0.5 block text-[11px] font-medium ${mine ? "text-sky" : "text-graphite/55"}`}>
                        {mine ? "You" : (m.author?.full_name ?? "Someone")} · {formatTime(m.created_at)}
                      </span>
                      {m.body}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {r.status === "pending" && (isRequester || canDecide) && (
            <Card>
              {r.awaiting_reply && (
                <p className="mb-3 rounded-2xl bg-amber/20 px-4 py-3 text-xs font-semibold text-[#7a5a00]">
                  {isRequester
                    ? `${r.kind === "regularisation" ? "HR" : "Your manager"} asked a question. Reply below.`
                    : `Waiting for ${firstName} to reply.`}
                </p>
              )}
              <RequestActions requestId={r.id} firstName={firstName} role={isRequester ? "requester" : "approver"} hasQuestion={hasQuestion} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
