import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { SetPasswordForm } from "./set-password-form";

export default async function SetPasswordPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) redirect("/login");
  const mustChange = Boolean((auth.claims.app_metadata as { must_change_password?: boolean } | undefined)?.must_change_password);

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-arctic px-5 py-10">
      <div className="pointer-events-none absolute inset-0 bg-architectural-grid opacity-70" aria-hidden />
      <div className="relative z-10 flex w-full max-w-[420px] flex-col gap-6 animate-fade-up">
        <Logo size={30} />
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-navy">{mustChange ? "Set your password" : "Change password"}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-graphite/65">
            {mustChange
              ? "You signed in with a temporary password from HR. Pick your own to continue."
              : "Choose a new password for your Venxr People account."}
          </p>
        </div>
        <Card className="p-6 sm:p-7">
          <SetPasswordForm />
          {mustChange ? (
            <form action="/auth/signout" method="post" className="mt-4">
              <button type="submit" className="block w-full text-center text-xs font-semibold text-navy/70 transition-colors hover:text-navy">
                Not now? Sign out
              </button>
            </form>
          ) : (
            <Link href="/me" className="mt-4 block text-center text-xs font-semibold text-navy/70 transition-colors hover:text-navy">
              Cancel and return to profile
            </Link>
          )}
        </Card>
      </div>
    </main>
  );
}
