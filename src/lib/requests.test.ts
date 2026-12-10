import { describe, expect, it } from "vitest";
import { countRequestDays, daysByMonth, describeDates, notificationText, wfhLimitProblem } from "./requests";

describe("countRequestDays", () => {
  // 21 Dec 2026 is a Monday.
  it("counts weekdays only", () => {
    expect(countRequestDays("2026-12-21", "2026-12-22", null)).toBe(2);
    expect(countRequestDays("2026-12-25", "2026-12-28", null)).toBe(2); // Fri → Mon
    expect(countRequestDays("2026-12-26", "2026-12-27", null)).toBe(0); // weekend only
  });

  it("counts a half day as 0.5, only on a single weekday", () => {
    expect(countRequestDays("2026-12-23", "2026-12-23", "first")).toBe(0.5);
    expect(countRequestDays("2026-12-23", "2026-12-24", "first")).toBe(0);
    expect(countRequestDays("2026-12-26", "2026-12-26", "second")).toBe(0);
  });

  it("returns 0 for a reversed or empty range", () => {
    expect(countRequestDays("2026-12-22", "2026-12-21", null)).toBe(0);
    expect(countRequestDays("", "2026-12-21", null)).toBe(0);
  });

  it("crosses a month boundary", () => {
    expect(countRequestDays("2026-11-30", "2026-12-04", null)).toBe(5);
  });
});

describe("describeDates", () => {
  it("formats single days, halves and ranges", () => {
    expect(describeDates("2026-12-21", "2026-12-21", null)).toBe("Mon, 21 Dec");
    expect(describeDates("2026-12-21", "2026-12-21", "first")).toBe("Mon, 21 Dec (first half)");
    expect(describeDates("2026-12-21", "2026-12-22", null)).toBe("21–22 Dec");
    expect(describeDates("2026-11-30", "2026-12-02", null)).toBe("30 Nov – 2 Dec");
  });
});

describe("notificationText", () => {
  it("reads naturally for each kind", () => {
    const base = { actor_name: "Rohan Deshpande", request_kind: "leave" as const, leave_type: "Casual", start_date: "2026-12-21", end_date: "2026-12-21", half: null };
    expect(notificationText({ ...base, kind: "request_approved" })).toBe("Rohan Deshpande approved your Casual leave on Mon, 21 Dec");
    expect(notificationText({ ...base, kind: "request_question" })).toBe("Rohan Deshpande has a question about your Casual leave on Mon, 21 Dec");
    expect(notificationText({ ...base, kind: "expense_paid", actor_name: "Meera Iyer", expense_amount: 450.5 })).toBe("Meera Iyer paid your ₹450.50 claim");
    expect(notificationText({ ...base, kind: "expense_submitted", actor_name: "Sneha Patil", expense_amount: 800 })).toBe("Sneha Patil claimed ₹800");
  });
});

describe("daysByMonth", () => {
  it("splits weekdays by month and counts halves", () => {
    expect([...daysByMonth("2026-12-30", "2027-01-04", null)]).toEqual([["2026-12", 2], ["2027-01", 2]]);
    expect([...daysByMonth("2026-12-23", "2026-12-23", "second")]).toEqual([["2026-12", 0.5]]);
  });
});

describe("wfhLimitProblem", () => {
  const req = daysByMonth("2026-12-21", "2026-12-23", null); // 3 days in December

  it("allows anything when there's no limit", () => {
    expect(wfhLimitProblem(null, { "2026-12": 20 }, req)).toBeNull();
  });

  it("counts already pending/approved days toward the limit", () => {
    expect(wfhLimitProblem(4, { "2026-12": 1 }, req)).toBeNull();
    expect(wfhLimitProblem(4, { "2026-12": 2 }, req)).toEqual({ month: "2026-12", left: 2 });
  });
});
