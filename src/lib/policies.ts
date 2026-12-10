// M6 Policy centre: categories and the checks the publish form runs before uploading.

export const POLICY_CATEGORIES = ["leave", "attendance", "wfh", "expenses", "conduct", "handbook", "benefits", "it", "other"] as const;
export type PolicyCategory = (typeof POLICY_CATEGORIES)[number];

export const POLICY_CATEGORY_LABEL: Record<PolicyCategory, string> = {
  leave: "Leave",
  attendance: "Attendance",
  wfh: "Work from home",
  expenses: "Expenses",
  conduct: "Code of conduct",
  handbook: "HR handbook",
  benefits: "Benefits",
  it: "IT & security",
  other: "Other",
};

export const MAX_POLICY_BYTES = 10 * 1024 * 1024;

export function isPolicyCategory(value: unknown): value is PolicyCategory {
  return typeof value === "string" && (POLICY_CATEGORIES as readonly string[]).includes(value);
}

/** The reason a policy can't be published yet, or null when it's ready. Title and category only matter for a new policy. */
export function policyProblem(input: {
  isNew: boolean;
  title: string;
  category: string;
  effectiveDate: string;
  file: { type: string; size: number } | null;
}): string | null {
  if (input.isNew && !input.title.trim()) return "Give the policy a title.";
  if (input.isNew && input.title.trim().length > 120) return "Keep the title under 120 characters.";
  if (input.isNew && !isPolicyCategory(input.category)) return "Pick a category.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate)) return "Add the date the policy takes effect.";
  if (!input.file) return "Attach the policy as a PDF.";
  if (input.file.type !== "application/pdf") return "Policies must be PDF files.";
  if (input.file.size > MAX_POLICY_BYTES) return "The PDF is over 10 MB. Export a smaller copy.";
  return null;
}

/** Case-insensitive match on title, summary or category name, for the library search box. */
export function matchesPolicySearch(policy: { title: string; summary: string | null; category: PolicyCategory }, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [policy.title, policy.summary ?? "", POLICY_CATEGORY_LABEL[policy.category]].some((s) => s.toLowerCase().includes(q));
}

export function formatFileSize(bytes: number | null): string {
  if (!bytes) return "PDF";
  if (bytes < 1024 * 1024) return `PDF · ${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `PDF · ${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
