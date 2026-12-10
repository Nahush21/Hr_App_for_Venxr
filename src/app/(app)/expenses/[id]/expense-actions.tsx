"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

const TEXTAREA = "w-full rounded-2xl border border-periwinkle bg-white px-4 py-3 text-base text-graphite outline-none focus:border-navy";

/** Approver: approve / reject (reason). HR: mark paid (reference). Claimant: cancel. */
export function ExpenseActions({ id, mode, firstName }: { id: string; mode: "decide" | "pay" | "cancel"; firstName: string }) {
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

  const note = text.trim();
  return (
    <div className="flex flex-col gap-3">
      {mode !== "cancel" && (
        <label className="flex flex-col gap-1 text-sm font-medium text-navy">
          {mode === "decide" ? `Comment for ${firstName} (needed to reject)` : "Payment reference (UTR / NEFT / UPI, optional)"}
          <textarea rows={2} maxLength={mode === "decide" ? 500 : 100} value={text} onChange={(e) => setText(e.target.value)} className={TEXTAREA} />
        </label>
      )}
      {error && (
        <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {error}
        </p>
      )}
      {mode === "decide" && (
        <div className="grid grid-cols-2 gap-2">
          <Button disabled={busy !== null} onClick={() => call("approve", "decide_expense", { p_id: id, p_approve: true, p_comment: note || null })}>
            {busy === "approve" ? "Approving…" : "Approve"}
          </Button>
          <Button
            variant="danger"
            disabled={busy !== null}
            onClick={() => (note ? call("reject", "decide_expense", { p_id: id, p_approve: false, p_comment: note }) : setError(`Add a reason so ${firstName} knows why it was rejected.`))}
          >
            {busy === "reject" ? "Rejecting…" : "Reject"}
          </Button>
        </div>
      )}
      {mode === "pay" && (
        <Button disabled={busy !== null} onClick={() => call("pay", "mark_expense_paid", { p_id: id, p_reference: note || null }, "Mark this claim as paid?")}>
          {busy === "pay" ? "Saving…" : "Mark as paid"}
        </Button>
      )}
      {mode === "cancel" && (
        <Button variant="danger" disabled={busy !== null} onClick={() => call("cancel", "cancel_expense", { p_id: id }, "Cancel this claim?")}>
          {busy === "cancel" ? "Cancelling…" : "Cancel claim"}
        </Button>
      )}
    </div>
  );
}
