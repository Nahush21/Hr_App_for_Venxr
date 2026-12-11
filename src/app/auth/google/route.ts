import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Starts Google sign-in on the server and redirects straight to Google.
 * The login button is a plain link here because an installed Android PWA
 * often ignores a script-driven jump to another site, leaving the button stuck.
 */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
      skipBrowserRedirect: true,
      // No hd filter: Venxr's mail is on Microsoft 365, so most people sign in with a personal
      // Google account they created for their work address, which hd ("Workspace only") would
      // hide. The domain is checked on the server (callback route and link_auth_user).
      queryParams: { prompt: "select_account" },
    },
  });

  if (error || !data.url) {
    const reason = error && /not enabled|unsupported provider/i.test(error.message) ? "provider_disabled" : "oauth";
    return NextResponse.redirect(new URL(`/login?error=${reason}`, origin));
  }
  return NextResponse.redirect(data.url);
}
