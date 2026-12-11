import { SetupNotice } from "@/components/setup-notice";
import { oauthErrorMessage } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; error_description?: string }>;
}) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const { error, error_description } = await searchParams;
  return <LoginForm initialError={oauthErrorMessage(error, error_description)} />;
}
