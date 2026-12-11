import { describe, expect, it } from "vitest";
import { dayStatus, monthBounds, monthGrid, monthTitle } from "./calendar";

describe("monthGrid", () => {
  it("starts on Monday: Dec 2026 begins on a Tuesday", () => {
    const weeks = monthGrid(2026, 12);
    expect(weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks).toHaveLength(5);
    expect(weeks[4]).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null, null]);
  });

  it("handles a month that starts on Monday and leap February", () => {
    expect(monthGrid(2027, 2)[0]![0]).toBe("2027-02-01");
    expect(monthGrid(2028, 2).flat().filter(Boolean)).toHaveLength(29);
  });

  it("always gives full weeks", () => {
    for (let m = 1; m <= 12; m++) for (const w of monthGrid(2026, m)) expect(w).toHaveLength(7);
  });
});

describe("monthBounds / monthTitle", () => {
  it("gives the month's first and last date", () => {
    expect(monthBounds("2026-12-10")).toEqual({ year: 2026, month: 12, from: "2026-12-01", to: "2026-12-31" });
    expect(monthBounds("2028-02-03").to).toBe("2028-02-29");
  });
  it("names the month", () => {
    expect(monthTitle(2026, 12)).toBe("December 2026");
  });
});

describe("dayStatus", () => {
  const today = "2026-12-10"; // Thursday
  const none = { requests: [], sessions: [], totalMinutes: 0 };
  it("names leave, WFH and attendance", () => {
    expect(dayStatus("2026-12-09", today, { ...none, requests: [{ kind: "leave", status: "approved", half: null }] }).label).toBe("On leave");
    expect(dayStatus("2026-12-09", today, { requests: [], sessions: [{ status: "closed" }], totalMinutes: 480 }).label).toBe("Present");
    expect(dayStatus("2026-12-09", today, { requests: [{ kind: "wfh", status: "approved", half: null }], sessions: [{ status: "closed" }], totalMinutes: 400 }).label).toBe("Worked from home");
    expect(dayStatus("2026-12-09", today, { ...none, sessions: [{ status: "missed_punch" }] })).toEqual({ label: "Missed punch", tone: "danger" });
    expect(dayStatus("2026-12-09", today, { ...none, sessions: [{ status: "regularised" }], totalMinutes: 480 }).label).toBe("Regularised");
    expect(dayStatus("2026-12-14", today, { ...none, requests: [{ kind: "wfh", status: "approved", half: null }] }).label).toBe("WFH planned");
    expect(dayStatus("2026-12-14", today, { ...none, requests: [{ kind: "leave", status: "pending", half: null }] }).label).toBe("Request pending");
  });
  it("falls back to weekend, upcoming, today and no check-in", () => {
    expect(dayStatus("2026-12-12", today).label).toBe("Weekend");
    expect(dayStatus("2026-12-15", today).label).toBe("Upcoming");
    expect(dayStatus(today, today).label).toBe("Not checked in yet");
    expect(dayStatus("2026-12-08", today)).toEqual({ label: "No check-in", tone: "danger" });
  });
  it("names a holiday instead of a missing check-in, but still shows work done on it", () => {
    expect(dayStatus("2026-12-08", today, { ...none, holiday: "Test Day" })).toEqual({ label: "Holiday · Test Day", tone: "neutral" });
    expect(dayStatus("2026-12-08", today, { requests: [], sessions: [{ status: "closed" }], totalMinutes: 60, holiday: "Test Day" }).label).toBe("Present");
  });
});
