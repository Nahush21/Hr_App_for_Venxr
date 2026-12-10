"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { Button } from "@/components/ui";
import { PASSWORD_MIN } from "@/lib/password";
import { setOwnPassword, type SetPasswordState } from "./actions";

const INPUT =
  "h-12 w-full rounded-2xl border border-periwinkle/80 bg-arctic/70 px-4 pr-12 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setOwnPassword, { error: null });
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="flex flex-col gap-4">
      {(["password", "confirm"] as const).map((name) => (
        <label key={name} className="flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70">
          {name === "password" ? "New password" : "Confirm password"}
          <span className="relative">
            <input
              name={name}
              type={show ? "text" : "password"}
              required
              minLength={PASSWORD_MIN}
              autoComplete="new-password"
              className={INPUT}
            />
            {name === "password" && (
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-navy/55 hover:text-navy"
              >
                {show ? <EyeOff className="size-4" strokeWidth={2} /> : <Eye className="size-4" strokeWidth={2} />}
              </button>
            )}
          </span>
        </label>
      ))}
      <p className="text-xs text-graphite/60">At least {PASSWORD_MIN} characters, combining letters and numbers.</p>
      {state.error && (
        <p role="alert" className="rounded-2xl bg-coral/15 px-4 py-3 text-xs font-medium text-[#a3202a] ring-1 ring-coral/30">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="h-12 w-full">
        <KeyRound className="size-4" strokeWidth={2} />
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
