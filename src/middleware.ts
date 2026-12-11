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
  const mustChange = (data?.claims.app_metadata as { must_change_password?: boolean } | undefined)?.must_change_password;
  if (user && mustChange && path !== "/set-password" && !isPublic) {
    return NextResponse.redirect(new URL("/set-password", request.url));
  }
  if (user && path === "/login") {
    return NextResponse.redirect(new URL(mustChange ? "/set-password" : "/", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|brand/|manifest.webmanifest|sw.js).*)"],
};
