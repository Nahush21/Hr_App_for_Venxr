"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

type Props = {
  requestId: string;
  firstName: string;
  role: "requester" | "approver";
  /** Requester only: someone asked a question, so a reply box is shown. */
  hasQuestion: boolean;
};

const TEXTAREA = "w-full rounded-2xl border border-periwinkle bg-white px-4 py-3 text-base text-graphite outline-none focus:border-navy";

export function RequestActions({ requestId, firstName, role, hasQuestion }: Props) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function call(action: string, fn: string, args: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(action);
    setError(null);
    const { error: rpcError } = await createClient().rpc(fn, args);
    setBusy(null);
    if (rpcError) return setError(rpcError.message);
    setText("");
    router.refresh();
  }

  const comment = text.trim();

  return (
    <div className="flex flex-col gap-3">
      {(role === "approver" || hasQuestion) && (
        <label className="flex flex-col gap-1 text-sm font-medium text-navy">
          {role === "approver" ? `Comment or question for ${firstName}` : "Your reply"}
          <textarea rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} className={TEXTAREA} />
        </label>
      )}
      {error && (
        <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {error}
        </p>
      )}

      {role === "approver" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button
              disabled={busy !== null}
              onClick={() => call("approve", "decide_request", { p_request_id: requestId, p_approve: true, p_comment: comment || null })}
            >
              {busy === "approve" ? "Approving…" : "Approve"}
            </Button>
            <Button
              variant="danger"
              disabled={busy !== null}
              onClick={() =>
                comment
                  ? call("reject", "decide_request", { p_request_id: requestId, p_approve: false, p_comment: comment })
                  : setError(`Add a comment so ${firstName} knows why it was rejected.`)
              }
            >
              {busy === "reject" ? "Rejecting…" : "Reject"}
            </Button>
          </div>
          <Button
            variant="secondary"
            disabled={busy !== null || !comment}
            onClick={() => call("ask", "post_request_message", { p_request_id: requestId, p_body: comment })}
          >
            {busy === "ask" ? "Sending…" : "Ask a question instead"}
          </Button>
        </>
      ) : (
        <>
          {hasQuestion && (
            <Button disabled={busy !== null || !comment} onClick={() => call("reply", "post_request_message", { p_request_id: requestId, p_body: comment })}>
              {busy === "reply" ? "Sending…" : "Send reply"}
            </Button>
          )}
          <Button
            variant="danger"
            disabled={busy !== null}
            onClick={() => call("cancel", "cancel_request", { p_request_id: requestId }, "Cancel this request?")}
          >
            {busy === "cancel" ? "Cancelling…" : "Cancel request"}
          </Button>
        </>
      )}
    </div>
  );
}
