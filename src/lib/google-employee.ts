import "server-only";
import type { User } from "@supabase/supabase-js";
import { isAllowedGoogleDomain, isGoogleAuthClaims } from "./auth";
import { createAdminClient } from "./supabase/admin";

type Row = { id: string; active: boolean; auth_user_id: string | null; photo_url: string | null };

/** Name and photo Google sent with the sign-in. */
export function googleProfile(user: Pick<User, "email" | "user_metadata">) {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return {
    fullName: str(meta.full_name) ?? str(meta.name) ?? (user.email ?? "").split("@")[0],
    photoUrl: str(meta.avatar_url) ?? str(meta.picture),
  };
}

/**
 * After a verified Google sign-in from @venxr.tech / @venanalytics.io: make sure the person has an
 * active employee record linked to this login, creating one if HR hasn't added them, and
 * fill in their Google photo if they have none. Returns false if they must not get in
 * (e.g. HR deactivated them).
 */
export async function ensureGoogleEmployee(user: User): Promise<boolean> {
  if (!user.email || !isAllowedGoogleDomain(user.email)) return false;
  if (!isGoogleAuthClaims({ app_metadata: user.app_metadata })) return false;

  const admin = createAdminClient();
  const { fullName, photoUrl } = googleProfile(user);
  const cols = "id, active, auth_user_id, photo_url";

  let { data: row } = await admin.from("employees").select(cols).eq("auth_user_id", user.id).maybeSingle<Row>();
  if (!row) {
    ({ data: row } = await admin.from("employees").select(cols).eq("email", user.email.toLowerCase()).maybeSingle<Row>());
  }

  if (!row) {
    const { error } = await admin.from("employees").insert({
      auth_user_id: user.id,
      email: user.email.toLowerCase(),
      full_name: fullName,
      photo_url: photoUrl,
      role: "employee",
    });
    if (error) throw new Error(`could not create employee: ${error.message}`);
    return true;
  }

  if (!row.active) return false;
  if (row.auth_user_id && row.auth_user_id !== user.id) return false;

  const patch: Partial<Row> = {};
  if (!row.auth_user_id) patch.auth_user_id = user.id;
  if (!row.photo_url && photoUrl) patch.photo_url = photoUrl;
  if (Object.keys(patch).length) {
    const { error } = await admin.from("employees").update(patch).eq("id", row.id);
    if (error) throw new Error(`could not update employee: ${error.message}`);
  }
  return true;
}
