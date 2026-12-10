import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateTempPassword } from "./password";

/**
 * Gives an employee a temporary password they must change at first sign-in.
 * Creates their login if they don't have one yet (the DB trigger links it).
 */
export async function issueTempPassword(admin: SupabaseClient, employee: { id: string; email: string; auth_user_id: string | null }) {
  const password = generateTempPassword();
  const app_metadata = { must_change_password: true };

  if (employee.auth_user_id) {
    const { error } = await admin.auth.admin.updateUserById(employee.auth_user_id, { password, app_metadata });
    if (error) throw error;
    return password;
  }

  const { error } = await admin.auth.admin.createUser({ email: employee.email, password, email_confirm: true, app_metadata });
  if (!error) return password;

  // A login exists but isn't linked (e.g. the employee row was re-created): find and link it.
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  const existing = list.users.find((u) => u.email?.toLowerCase() === employee.email.toLowerCase());
  if (!existing) throw error;
  const { error: updateError } = await admin.auth.admin.updateUserById(existing.id, { password, app_metadata });
  if (updateError) throw updateError;
  const { error: linkError } = await admin.from("employees").update({ auth_user_id: existing.id }).eq("id", employee.id);
  if (linkError) throw linkError;
  return password;
}
