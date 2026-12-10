import { cache } from "react";
import type { Role } from "./roles";
import { createClient } from "./supabase/server";

// One flag per slice (IMPLEMENTATION_MAP.md). Off until the slice's gate passes.
// The live value comes from public.feature_flags; these are the fallbacks.
export const FEATURE_DEFAULTS = {
  attendance: false,
  leave: false,
  wfh: false,
  regularisation: false,
  team: false,
  org: false,
  policies: false,
  expenses: false,
  badges: false,
} as const;

export type Feature = keyof typeof FEATURE_DEFAULTS;
export type FeatureFlags = Record<Feature, boolean>;

export const getFeatureFlags = cache(async (): Promise<FeatureFlags> => {
  const flags: FeatureFlags = { ...FEATURE_DEFAULTS };
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("key,enabled");
  for (const row of data ?? []) {
    if (row.key in flags) flags[row.key as Feature] = row.enabled;
  }
  return flags;
});

/**
 * Super-admins see every feature, switched on or not, so the team can verify a
 * slice in production before staff see it.
 */
export function isVisible(flags: FeatureFlags, feature: Feature, role: Role): boolean {
  return flags[feature] || role === "super_admin";
}
