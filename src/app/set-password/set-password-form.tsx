"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui";
import { PASSWORD_MIN } from "@/lib/password";
import { setOwnPassword, type SetPasswordState } from "./actions";

const INPUT = "h-12 w-full rounded-2xl border border-periwinkle px-4 pr-12 text-base text-graphite outline-none focus:border-navy";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setOwnPassword, { error: null });
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="flex flex-col gap-4">
      {(["password", "confirm"] as const).map((name) => (
        <label key={name} className="flex flex-col gap-2 text-sm font-medium text-navy">
          {name === "password" ? "New password" : "Type it again"}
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
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-navy"
              >
                {show ? <EyeOff className="size-5" strokeWidth={2} /> : <Eye className="size-5" strokeWidth={2} />}
              </button>
            )}
          </span>
        </label>
      ))}
      <p className="text-xs text-graphite/70">At least {PASSWORD_MIN} characters, with letters and numbers.</p>
      {state.error && (
        <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
