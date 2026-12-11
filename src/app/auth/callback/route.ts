import { NextResponse, type NextRequest } from "next/server";
import { isAllowedGoogleDomain } from "@/lib/auth";
import { ensureGoogleEmployee } from "@/lib/google-employee";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles Google OAuth callback from Supabase Auth.
 * Only `@venxr.tech` / `@venanalytics.io` Google accounts get in; their employee record is
 * linked or created here on sign-in (ensureGoogleEmployee), not in the auth trigger (0033).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const oauthErr = searchParams.get("error");
  const oauthDesc = searchParams.get("error_description");

  const toLogin = (reason: string, detail?: string | null) => {
    const url = new URL("/login", origin);
    url.searchParams.set("error", reason);
    if (detail) url.searchParams.set("error_description", detail.slice(0, 200));
    return NextResponse.redirect(url);
  };

  if (oauthErr) {
    // Shows in Vercel runtime logs, so a failed sign-in can be diagnosed.
    console.error("[auth/callback] provider error", { error: oauthErr, description: oauthDesc });
    const reason = oauthDesc && /not registered/i.test(oauthDesc) ? "not_registered" : "oauth";
    return toLogin(reason, `${oauthErr}: ${oauthDesc ?? ""}`);
  }
  if (!code) {
    console.error("[auth/callback] no code in callback URL");
    return toLogin("oauth", "no code returned");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    console.error("[auth/callback] code exchange failed", { message: error?.message });
    return toLogin("oauth", error?.message ?? "no user");
  }

  if (!isAllowedGoogleDomain(data.user.email)) {
    await supabase.auth.signOut();
    return toLogin("domain");
  }

  // Any @venxr.tech / @venanalytics.io Google account gets in: link or create their employee
  // record (HR doesn't need to add them first) and use their Google photo.
  let allowed = false;
  try {
    allowed = await ensureGoogleEmployee(data.user);
  } catch (e) {
    console.error("[auth/callback] employee setup failed", e);
    await supabase.auth.signOut();
    return toLogin("oauth", (e as Error).message);
  }
  if (!allowed) {
    await supabase.auth.signOut();
    return toLogin("not_registered");
  }

  // Signing in with Google proves who it is, so a temporary password from HR
  // doesn't have to be replaced first; clear the flag and refresh the token.
  const mustChange = Boolean(
    (data.user.app_metadata as { must_change_password?: boolean } | undefined)?.must_change_password,
  );
  if (mustChange) {
    const { error: flagError } = await createAdminClient().auth.admin.updateUserById(data.user.id, {
      app_metadata: { must_change_password: false },
    });
    if (flagError) return NextResponse.redirect(new URL("/set-password", origin));
    await supabase.auth.refreshSession();
  }
  return NextResponse.redirect(new URL("/", origin));
}
