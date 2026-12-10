import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { EMPLOYEE_COLUMNS, type Employee } from "./types";

/** The signed-in employee. Redirects if signed out or not (or no longer) registered. */
export const requireEmployee = cache(async (): Promise<Employee> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("employees")
    .select(EMPLOYEE_COLUMNS)
    .eq("auth_user_id", user.id)
    .eq("active", true)
    .maybeSingle<Employee>();
  if (!data) redirect("/auth/not-registered");
  return data;
});
