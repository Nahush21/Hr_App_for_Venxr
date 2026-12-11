import { NextResponse, type NextRequest } from "next/server";
import { isAllowedGoogleDomain } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles Google OAuth callback from Supabase Auth.
 * Only `@venxr.tech` / `@venxr.io` Google accounts get in; the database creates
 * their employee record on first sign-in (migrations 0029, 0031).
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

  const { data: employee } = await supabase
    .from("employees")
    .select("id, photo_url")
    .eq("auth_user_id", data.user.id)
    .eq("active", true)
    .maybeSingle<{ id: string; photo_url: string | null }>();

  if (!employee) {
    await supabase.auth.signOut();
    return toLogin("not_registered");
  }

  // Use the Google profile photo when the employee has none yet (an uploaded photo is kept).
  const meta = data.user.user_metadata as { avatar_url?: string; picture?: string } | undefined;
  const googlePhoto = meta?.avatar_url || meta?.picture;
  if (!employee.photo_url && googlePhoto) {
    try {
      await createAdminClient().from("employees").update({ photo_url: googlePhoto }).eq("id", employee.id);
    } catch (e) {
      console.error("[auth/callback] could not save Google photo", e);
    }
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
