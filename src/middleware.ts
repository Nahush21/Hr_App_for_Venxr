import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/env";

// /api/push is called by the database; it only delivers a notification to its own recipient.
// /privacy must stay public: Google's OAuth consent screen links to it.
const PUBLIC_PATHS = ["/login", "/auth", "/api/health", "/api/push", "/preview", "/privacy"];

// Refreshes the Supabase session cookie on every request and sends signed-out users to /login.
export async function middleware(request: NextRequest) {
  if (!isSupabaseConfigured) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims verifies the JWT locally against the project's public signing key
  // (no network call once the key is cached) and refreshes an expired session.
  const { data, error } = await supabase.auth.getClaims();
  const user = data?.claims.sub;
  // A dead session (e.g. ended by a password reset) leaves cookies that fail to
  // refresh on every request; clear them so the user just lands on sign-in.
  if (error && !user) await supabase.auth.signOut({ scope: "local" });
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p));

  if (!user && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  // A temporary password from HR must be replaced before anything else.
  let mustChange = (data?.claims.app_metadata as { must_change_password?: boolean } | undefined)?.must_change_password;
  if (user && mustChange) {
    // The token can be stale (password already changed, or signed in with Google since):
    // ask the auth server, and refresh the session so the cookie stops carrying the flag.
    const { data: fresh } = await supabase.auth.getUser();
    if (fresh.user && !(fresh.user.app_metadata as { must_change_password?: boolean }).must_change_password) {
      await supabase.auth.refreshSession();
      mustChange = false;
    }
  }
  if (user && mustChange && path !== "/set-password" && !isPublic) {
    return redirectWithCookies(new URL("/set-password", request.url), response);
  }
  if (user && path === "/login") {
    return redirectWithCookies(new URL(mustChange ? "/set-password" : "/", request.url), response);
  }
  return response;
}

// Keeps any refreshed session cookies on a redirect.
function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|brand/|manifest.webmanifest|sw.js).*)"],
};
