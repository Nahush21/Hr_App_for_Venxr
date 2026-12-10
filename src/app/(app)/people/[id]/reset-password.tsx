"use client";

import { useActionState, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { resetPassword, type ResetState } from "./actions";

export function ResetPasswordCard({ employeeId, firstName }: { employeeId: string; firstName: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword, { password: null, error: null });
  const [copied, setCopied] = useState(false);

  return (
    <Card>
      <h2 className="flex items-center gap-2 font-bold">
        <KeyRound className="size-5 text-navy" strokeWidth={2} /> Password
      </h2>
      {state.password ? (
        <div className="mt-2 flex flex-col gap-3">
          <p className="text-sm text-graphite/80">
            Give {firstName} this temporary password in person or by direct message. It&apos;s shown only once; they&apos;ll choose their own when they sign in.
          </p>
          <p className="rounded-2xl bg-lavender px-4 py-3 text-center font-heading text-2xl font-bold tracking-wider text-navy select-all">
            {state.password}
          </p>
          <Button
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(state.password!);
              setCopied(true);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      ) : (
        <form
          action={action}
          onSubmit={(e) => {
            if (!confirm(`Reset ${firstName}'s password? Their current password stops working.`)) e.preventDefault();
          }}
          className="mt-2 flex flex-col gap-3"
        >
          <p className="text-sm text-graphite/70">Creates a temporary password. Use it for a new joiner or a forgotten password.</p>
          <input type="hidden" name="employeeId" value={employeeId} />
          <Button variant="secondary" disabled={pending}>
            {pending ? "Resetting…" : "Reset password"}
          </Button>
        </form>
      )}
      {state.error && (
        <p role="alert" className="mt-3 rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {state.error}
        </p>
      )}
    </Card>
  );
}
