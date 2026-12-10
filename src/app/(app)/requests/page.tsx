import { redirect } from "next/navigation";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { requireEmployee } from "@/lib/session";

// The Requests tab opens the first section that's switched on: Leave, WFH, then Expenses.
export default async function RequestsPage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  if (isVisible(flags, "leave", me.role)) redirect("/leave");
  if (isVisible(flags, "wfh", me.role)) redirect("/wfh");
  if (isVisible(flags, "expenses", me.role)) redirect("/expenses");
  redirect("/");
}
