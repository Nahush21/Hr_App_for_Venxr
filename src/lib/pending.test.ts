import { describe, expect, it } from "vitest";
import { bannerItems, pendingTotal } from "./pending";

const zero = { leave: 0, wfh: 0, regularisation: 0, expenses: 0 };

describe("pending banner", () => {
  it("totals counts", () => {
    expect(pendingTotal(null)).toBe(0);
    expect(pendingTotal({ leave: 2, wfh: 1, regularisation: 1, expenses: 3 })).toBe(7);
  });

  it("an employee sees only their own requests", () => {
    const items = bannerItems(null, 0, { ...zero, leave: 1, regularisation: 1, awaitingPayment: 2 });
    expect(items.waiting).toEqual([]);
    expect(items.mine.map((i) => [i.label, i.count, i.href])).toEqual([
      ["Leave", 1, "/leave"],
      ["Attendance fixes", 1, "/attendance#fix"],
      ["Awaiting payment", 2, "/expenses"],
    ]);
  });

  it("an approver sees what's waiting for them; HR also sees claims to pay", () => {
    const manager = bannerItems({ ...zero, leave: 2, wfh: 1, expenses: 1 }, 0, { ...zero, awaitingPayment: 0 });
    expect(manager.waiting.map((i) => [i.label, i.count])).toEqual([
      ["Leave & WFH", 3],
      ["Expense claims", 1],
    ]);
    expect(manager.mine).toEqual([]);
    const hr = bannerItems({ ...zero, regularisation: 4 }, 2, null, 3);
    expect(hr.waiting.map((i) => [i.label, i.count, i.href])).toEqual([
      ["Attendance fixes", 4, "/approvals"],
      ["Claims to pay", 2, "/expenses/all?status=approved"],
      ["Waiting on managers", 3, "/approvals?scope=all"],
    ]);
  });

  it("anyone sees 1:1 invites and appraisal reviews they owe", () => {
    const items = bannerItems(null, 0, null, 0, { invites: 2, selfReview: 1, teamReviews: 3 });
    expect(items.waiting.map((i) => [i.label, i.count, i.href])).toEqual([
      ["1:1 invites", 2, "/meetings"],
      ["Your self-review", 1, "/appraisal"],
      ["Team reviews to write", 3, "/appraisal"],
    ]);
  });
});
