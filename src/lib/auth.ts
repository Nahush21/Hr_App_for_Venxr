export const ALLOWED_GOOGLE_DOMAIN = "venxr.tech";

/** Only exact `@venxr.tech` email addresses are permitted for Google Sign-In. */
export function isAllowedGoogleDomain(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at <= 0) return false;
  return normalized.slice(at + 1) === ALLOWED_GOOGLE_DOMAIN;
}

/** Whether JWT claims indicate Google OAuth (either primary provider or linked identity). */
export function isGoogleAuthClaims(claims: Record<string, unknown> | undefined): boolean {
  const meta = claims?.app_metadata as { provider?: string; providers?: string[] } | undefined;
  if (!meta) return false;
  return meta.provider === "google" || (Array.isArray(meta.providers) && meta.providers.includes("google"));
}

export function oauthErrorMessage(code: string | null | undefined, description?: string | null): string | null {
  if (code === "domain") {
    return `Only @${ALLOWED_GOOGLE_DOMAIN} Google accounts can sign in.`;
  }
  if (code === "not_registered") {
    return "This @venxr.tech email isn't registered with Venxr People yet. Ask HR to add you.";
  }
  if (code === "provider_disabled") {
    return "Google sign-in isn't enabled on Supabase Auth yet. Enable Google under Authentication → Providers.";
  }
  if (code === "oauth") {
    if (description && /not registered/i.test(description)) {
      return "This @venxr.tech email isn't registered with Venxr People yet. Ask HR to add you.";
    }
    return "Google sign-in didn't complete. Please try again.";
  }
  return null;
}
