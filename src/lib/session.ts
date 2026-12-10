import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { EMPLOYEE_COLUMNS, type Employee } from "./types";

/** The signed-in employee. Redirects if signed out or not (or no longer) registered. */
export const requireEmployee = cache(async (): Promise<Employee> => {
  const supabase = await createClient();
  // Verified locally (signature + expiry); the database re-checks the same JWT.
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) redirect("/login");

  const { data } = await supabase
    .from("employees")
    .select(EMPLOYEE_COLUMNS)
    .eq("auth_user_id", userId)
    .eq("active", true)
    .maybeSingle<Employee>();
  if (!data) redirect("/auth/not-registered");
  return data;
});
