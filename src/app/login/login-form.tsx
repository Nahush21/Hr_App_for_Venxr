"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/logo";
import { Button, Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

type Step = "email" | "code";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const address = email.trim().toLowerCase();

    const { data: registered, error: rpcError } = await supabase.rpc("is_registered_email", { p_email: address });
    if (rpcError) {
      setError("Could not reach the server. Check your connection and try again.");
    } else if (!registered) {
      setError("This email isn't registered with Venxr People. Ask HR to add you.");
    } else {
      const { error: otpError } = await supabase.auth.signInWithOtp({ email: address });
      if (!otpError) {
        setStep("code");
      } else if (otpError.status === 429) {
        // Rate-limited: a code sent earlier is still valid, so let them enter it.
        setStep("code");
        setError("Too many codes were requested. Use the latest code you received, or try again in a few minutes.");
      } else {
        setError(otpError.message);
      }
    }
    setBusy(false);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: verifyError } = await createClient().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: "email",
    });
    if (verifyError) {
      setError("That code didn't work. Check the latest email or request a new code.");
      setBusy(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 p-6">
      <div>
        <Logo />
        <h1 className="mt-6 text-3xl font-bold">Sign in</h1>
        <p className="mt-2 text-sm text-graphite/70">Use your Venxr work email. We&apos;ll send you a one-time code.</p>
      </div>

      <Card className="p-6">
        {step === "email" ? (
          <form onSubmit={sendCode} className="flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-sm font-medium text-navy">
              Work email
              <input
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@venxr.com"
                className="h-12 rounded-2xl border border-periwinkle px-4 text-base font-normal text-graphite outline-none focus:border-navy"
              />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send code"}
            </Button>
            <button
              type="button"
              disabled={!email.includes("@")}
              onClick={() => { setStep("code"); setError(null); }}
              className="text-sm font-medium text-navy underline disabled:text-graphite/40 disabled:no-underline"
            >
              I already have a code
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-4">
            <p className="text-sm text-graphite/80">
              We sent a code to <strong>{email}</strong>.
            </p>
            <label className="flex flex-col gap-2 text-sm font-medium text-navy">
              Code from the email
              <input
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6,10}"
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="h-12 rounded-2xl border border-periwinkle px-4 text-center font-heading text-2xl tracking-[0.4em] text-graphite outline-none focus:border-navy"
              />
            </label>
            <Button type="submit" disabled={busy || code.length < 6}>
              {busy ? "Checking…" : "Sign in"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => { setStep("email"); setCode(""); setError(null); }}>
              Use a different email
            </Button>
          </form>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
            {error}
          </p>
        )}
      </Card>
    </main>
  );
}
