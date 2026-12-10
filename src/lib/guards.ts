import { redirect } from "next/navigation";
import { getFeatureFlags, isVisible, type Feature } from "./features";
import { requireEmployee } from "./session";

/** Page guard: sends the user Home if any of the features is switched off for them. */
export async function requireFeature(...features: Feature[]) {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  if (!features.some((f) => isVisible(flags, f, me.role))) redirect("/");
  return { me, flags };
}
