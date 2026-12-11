"use server";

import { redirect } from "next/navigation";
import { passwordProblem } from "@/lib/password";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type SetPasswordState = { error: string | null };

export async function setOwnPassword(_prev: SetPasswordState, form: FormData): Promise<SetPasswordState> {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) redirect("/login");

  const problem = passwordProblem(password, auth.claims.email as string | undefined);
  if (problem) return { error: problem };
  if (password !== confirm) return { error: "The two passwords don't match." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "That's already your password. Choose a different one, or sign out and sign in with it."
          : error.message,
    };
  }

  // Clear the "must change" flag, then refresh so the new session no longer carries it.
  const { error: flagError } = await createAdminClient().auth.admin.updateUserById(auth.claims.sub, {
    app_metadata: { must_change_password: false },
  });
  if (flagError) return { error: "Your password was saved, but we couldn't finish. Sign out and sign in with the new password." };
  const { error: refreshError } = await supabase.auth.refreshSession();
  if (refreshError) {
    // The password is saved; a fresh sign-in gets a token without the flag.
    await supabase.auth.signOut();
    redirect("/login?error=password_saved");
  }
  redirect("/?password=changed");
}
