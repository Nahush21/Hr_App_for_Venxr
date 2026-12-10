"use server";

import { issueTempPassword } from "@/lib/accounts";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export type ResetState = { password: string | null; error: string | null };

// Uses the service-role key, so every permission is checked here first:
// admins reset staff; only a super-admin resets a super-admin; nobody resets themselves here.
export async function resetPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) return { password: null, error: "Only HR or a super-admin can reset passwords." };

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("employees")
    .select("id,email,role,auth_user_id,active")
    .eq("id", String(form.get("employeeId")))
    .maybeSingle();
  if (!target || !target.active) return { password: null, error: "Employee not found." };
  if (target.id === me.id) return { password: null, error: "Use Me → Change password for your own account." };
  if (target.role === "super_admin" && me.role !== "super_admin") {
    return { password: null, error: "Only a super-admin can reset a super-admin's password." };
  }

  try {
    const password = await issueTempPassword(admin, target);
    await admin.from("audit_log").insert({
      actor_id: me.id,
      action: "reset_password",
      entity: "auth",
      entity_id: target.id,
      details: { email: target.email },
    });
    return { password, error: null };
  } catch (err) {
    return { password: null, error: `Couldn't reset: ${(err as Error).message}` };
  }
}
