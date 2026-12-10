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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Logo />
      <div>
        <h1 className="text-3xl font-bold">{mustChange ? "Choose your password" : "Change password"}</h1>
        <p className="mt-2 text-sm text-graphite/70">
          {mustChange
            ? "You signed in with a temporary password from HR. Pick your own to continue."
            : "Pick a new password for your Venxr People account."}
        </p>
      </div>
      <Card className="p-6">
        <SetPasswordForm />
        {!mustChange && (
          <Link href="/me" className="mt-4 block text-center text-sm font-medium text-navy underline">
            Cancel
          </Link>
        )}
      </Card>
    </main>
  );
}
