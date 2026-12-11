import { NextResponse, type NextRequest } from "next/server";
import { isAllowedGoogleDomain } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles Google OAuth callback from Supabase Auth.
 * Strictly enforces that the signed-in Google email belongs to `@venxr.tech`
 * and links to an active employee profile before allowing access.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const oauthErr = searchParams.get("error");
  const oauthDesc = searchParams.get("error_description");

  if (oauthErr) {
    const reason = oauthDesc && /not registered/i.test(oauthDesc) ? "not_registered" : "oauth";
    return NextResponse.redirect(new URL(`/login?error=${reason}`, origin));
  }
  if (!code) {
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }

  if (!isAllowedGoogleDomain(data.user.email)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=domain", origin));
  }

  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("auth_user_id", data.user.id)
    .eq("active", true)
    .maybeSingle();

  if (!employee) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=not_registered", origin));
  }

  const mustChange = Boolean(
    (data.user.app_metadata as { must_change_password?: boolean } | undefined)?.must_change_password,
  );
  return NextResponse.redirect(new URL(mustChange ? "/set-password" : "/", origin));
}
