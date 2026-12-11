import { cache } from "react";
import { redirect } from "next/navigation";
import { isAllowedGoogleDomain, isGoogleAuthClaims } from "./auth";
import { createClient } from "./supabase/server";
import { EMPLOYEE_COLUMNS, type Employee } from "./types";

/** The signed-in employee. Redirects if signed out or not (or no longer) registered. */
export const requireEmployee = cache(async (): Promise<Employee> => {
  const supabase = await createClient();
  // Verified locally (signature + expiry); the database re-checks the same JWT.
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims as Record<string, unknown> | undefined;
  const userId = claims?.sub as string | undefined;
  if (!userId) redirect("/login");

  if (isGoogleAuthClaims(claims) && !isAllowedGoogleDomain(claims?.email as string | undefined)) {
    await supabase.auth.signOut();
    redirect("/login?error=domain");
  }

  const { data } = await supabase
    .from("employees")
    .select(EMPLOYEE_COLUMNS)
    .eq("auth_user_id", userId)
    .eq("active", true)
    .maybeSingle<Employee>();
  if (!data) redirect("/auth/not-registered");
  return data;
});
