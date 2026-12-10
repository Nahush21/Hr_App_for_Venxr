"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const PILL_INPUT =
  "h-12 w-full rounded-full border border-periwinkle/85 bg-[#f2f4fb] px-5 text-sm font-normal text-graphite outline-none transition-all placeholder:text-graphite/45 focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/80";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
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
    <main className="relative flex min-h-dvh items-center overflow-hidden bg-[linear-gradient(125deg,#fbfcff_0%,#f1f4fe_48%,#e1e8ff_100%)] px-6 py-10 sm:px-10">
      {/* Large soft Venxr symbol watermark behind & beyond the sign-in card */}
      <div
        className="pointer-events-none absolute -right-14 top-[44%] z-0 -translate-y-1/2 select-none sm:right-[4%] sm:top-1/2 lg:right-[8%]"
        aria-hidden
      >
        <div
          className="size-[300px] bg-[#b9c8fb]/55 sm:size-[380px] lg:size-[460px]"
          style={{
            WebkitMaskImage: "url('/brand/venxr-mark-lg.png')",
            maskImage: "url('/brand/venxr-mark-lg.png')",
            WebkitMaskSize: "contain",
            maskSize: "contain",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
            maskPosition: "center",
          }}
        />
      </div>

      {/* Layered organic waves along the bottom */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full sm:h-40 md:h-48"
        aria-hidden
      >
        <path
          d="M0,150 C260,210 640,215 980,120 C1180,64 1330,42 1440,56 L1440,240 L0,240 Z"
          fill="#cfdafe"
          fillOpacity="0.6"
        />
        <path
          d="M0,185 C300,245 720,230 1070,138 C1240,94 1365,86 1440,96 L1440,240 L0,240 Z"
          fill="#8cc9fc"
        />
      </svg>

      {/* Main left-anchored content container */}
      <div className="relative z-10 mx-auto w-full max-w-5xl animate-fade-up">
        <div className="mx-auto flex w-full max-w-[430px] flex-col md:mx-0">
          {/* Brand mark + wordmark */}
          <div className="flex items-center gap-2.5">
            <Image src="/brand/venxr-mark.png" alt="" width={36} height={36} priority />
            <span className="font-heading text-3xl font-bold tracking-tight text-navy">venxr</span>
          </div>

          {/* HR Platform badge */}
          <div className="mt-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender/85 px-3.5 py-1.5 text-xs font-semibold text-navy/85 ring-1 ring-periwinkle/50">
              <Users className="size-3.5 text-navy/75" strokeWidth={2} />
              HR Platform
            </span>
          </div>

          {/* Title & subtitle */}
          <h1 className="mt-4 font-heading text-4xl font-bold tracking-tight text-navy">Sign in</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-graphite/75">
            Use your Venxr work email and password. First time? Use the temporary password from HR.
          </p>

          {/* White elevated sign-in card */}
          <section className="mt-6 rounded-[1.75rem] bg-white p-6 shadow-[0_14px_40px_-14px_rgba(5,5,69,0.12)] ring-1 ring-white sm:p-7">
            <form onSubmit={signIn} className="flex flex-col gap-4">
              <label className="flex flex-col gap-2 text-sm font-bold text-navy">
                <span className="inline-flex items-center gap-2">
                  <Mail className="size-4 text-navy" strokeWidth={1.9} />
                  Work email
                </span>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@venxr.com"
                  className={PILL_INPUT}
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-bold text-navy">
                <span className="inline-flex items-center gap-2">
                  <Lock className="size-4 text-navy" strokeWidth={1.9} />
                  Password
                </span>
                <span className="relative">
                  <input
                    type={show ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${PILL_INPUT} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-full text-navy/70 transition-colors hover:text-navy"
                  >
                    {show ? <EyeOff className="size-4" strokeWidth={2} /> : <Eye className="size-4" strokeWidth={2} />}
                  </button>
                </span>
              </label>

              {error && (
                <p
                  role="alert"
                  className="rounded-2xl bg-coral/15 px-4 py-3 text-xs font-medium leading-relaxed text-[#a3202a] ring-1 ring-coral/30"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="group relative mt-1 flex h-12 w-full items-center justify-center rounded-full bg-navy px-6 font-heading text-sm font-bold text-white shadow-md shadow-navy/20 transition-all duration-150 hover:bg-navy/92 active:scale-[0.985] disabled:cursor-not-allowed disabled:bg-navy/40"
              >
                <span>{busy ? "Signing in…" : "Sign in"}</span>
                {!busy && (
                  <ArrowRight
                    className="absolute right-5 size-4 text-white/90 transition-transform group-hover:translate-x-0.5"
                    strokeWidth={2.2}
                  />
                )}
              </button>

              <p className="mt-1 text-center text-xs text-graphite/75">
                <button
                  type="button"
                  onClick={() => setShowForgotHint((v) => !v)}
                  className="font-medium text-[#2f7cd3] underline decoration-[#2f7cd3]/60 underline-offset-2 hover:text-navy"
                >
                  Forgot your password?
                </button>{" "}
                HR can reset it for you.
              </p>

              {showForgotHint && (
                <p className="rounded-2xl bg-arctic px-3.5 py-2.5 text-center text-xs text-graphite/75 ring-1 ring-lavender">
                  Reach out to HR or your admin — they can generate a one-time temporary password from your profile page.
                </p>
              )}
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
