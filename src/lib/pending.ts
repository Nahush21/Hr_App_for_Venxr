// Home "Pending approvals" banner: which lines to show, worded per role.

export type PendingCounts = { leave: number; wfh: number; regularisation: number; expenses: number };
export type BannerItem = { label: string; count: number; href: string };
export type GrowthCounts = { invites: number; selfReview: number; teamReviews: number };
export type BannerAudience = "employee" | "manager" | "hr" | "account";

export function pendingTotal(c: PendingCounts | null): number {
  return c ? c.leave + c.wfh + c.regularisation + c.expenses : 0;
}

/** The links in "Waiting for you" (approvers) and "Your requests" (everyone who makes requests). */
export function bannerItems(
  waiting: PendingCounts | null,
  toPay: number,
  mine: (PendingCounts & { awaitingPayment: number }) | null,
  withOthers = 0,
  growth: GrowthCounts = { invites: 0, selfReview: 0, teamReviews: 0 },
): { waiting: BannerItem[]; mine: BannerItem[] } {
  const w: BannerItem[] = [];
  if (waiting) {
    if (waiting.leave + waiting.wfh) w.push({ label: "Leave & WFH", count: waiting.leave + waiting.wfh, href: "/approvals" });
    if (waiting.regularisation) w.push({ label: "Attendance fixes", count: waiting.regularisation, href: "/approvals" });
    if (waiting.expenses) w.push({ label: "Expense claims", count: waiting.expenses, href: "/approvals" });
  }
  if (toPay) w.push({ label: "Claims to pay", count: toPay, href: "/expenses/all?status=approved" });
  // HR: requests still with a manager, which HR can decide as the fallback (Approvals → All).
  if (withOthers) w.push({ label: "Waiting on managers", count: withOthers, href: "/approvals?scope=all" });
  // Anyone: 1:1 invites to answer and appraisal reviews due (decision-log #27, #28).
  if (growth.invites) w.push({ label: "1:1 invites", count: growth.invites, href: "/meetings" });
  if (growth.selfReview) w.push({ label: "Your self-review", count: growth.selfReview, href: "/appraisal" });
  if (growth.teamReviews) w.push({ label: "Team reviews to write", count: growth.teamReviews, href: "/appraisal" });

  const m: BannerItem[] = [];
  if (mine) {
    if (mine.leave) m.push({ label: "Leave", count: mine.leave, href: "/leave" });
    if (mine.wfh) m.push({ label: "WFH", count: mine.wfh, href: "/wfh" });
    if (mine.regularisation) m.push({ label: "Attendance fixes", count: mine.regularisation, href: "/attendance#fix" });
    if (mine.expenses) m.push({ label: "Expense claims", count: mine.expenses, href: "/expenses" });
    if (mine.awaitingPayment) m.push({ label: "Awaiting payment", count: mine.awaitingPayment, href: "/expenses" });
  }
  return { waiting: w, mine: m };
}

export const BANNER_TITLE: Record<BannerAudience, string> = {
  employee: "Your pending requests",
  manager: "Pending approvals",
  hr: "Pending with HR",
  account: "Pending approvals",
};
