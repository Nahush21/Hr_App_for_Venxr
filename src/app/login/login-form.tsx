"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button, Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

const INPUT = "h-12 w-full rounded-2xl border border-periwinkle px-4 text-base font-normal text-graphite outline-none focus:border-navy";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const address = email.trim().toLowerCase();

    const { error: signInError } = await supabase.auth.signInWithPassword({ email: address, password });
    if (!signInError) {
      router.replace("/");
      router.refresh();
      return;
    }

    if (signInError.status === 429) {
      setError("Too many attempts. Wait a few minutes and try again.");
    } else if (signInError.status === 400) {
      // Same message whether the email or the password is wrong, unless the email isn't registered at all.
      const { data: registered } = await supabase.rpc("is_registered_email", { p_email: address });
      setError(
        registered === false
          ? "This email isn't registered with Venxr People. Ask HR to add you."
          : "Email or password is incorrect. Forgot it? Ask HR to reset your password.",
      );
    } else {
      setError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 p-6">
      <div>
        <Logo />
        <h1 className="mt-6 text-3xl font-bold">Sign in</h1>
        <p className="mt-2 text-sm text-graphite/70">Use your Venxr work email and password. First time? Use the temporary password from HR.</p>
      </div>

      <Card className="p-6">
        <form onSubmit={signIn} className="flex flex-col gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium text-navy">
            Work email
            <input
              type="email"
              required
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@venxr.com"
              className={INPUT}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium text-navy">
            Password
            <span className="relative">
              <input
                type={show ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${INPUT} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-navy"
              >
                {show ? <EyeOff className="size-5" strokeWidth={2} /> : <Eye className="size-5" strokeWidth={2} />}
              </button>
            </span>
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
          <p className="text-center text-xs text-graphite/70">Forgot your password? HR can reset it for you.</p>
        </form>
        {error && (
          <p role="alert" className="mt-4 rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
            {error}
          </p>
        )}
      </Card>
    </main>
  );
}
