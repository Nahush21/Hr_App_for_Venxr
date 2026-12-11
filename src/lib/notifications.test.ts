import { describe, expect, it } from "vitest";
import { notificationCategory, notificationLink, notificationMessage, type NotificationDetail } from "./notifications";

const base: NotificationDetail = {
  id: "n1",
  kind: "request_submitted",
  actor_id: "a1",
  actor_name: "Priya Shah",
  request_id: null,
  request_kind: null,
  leave_type: null,
  start_date: null,
  end_date: null,
  half: null,
  expense_id: null,
  badge_award_id: null,
  detail: null,
};

describe("notificationLink", () => {
  it("opens the detail of what the notification is about", () => {
    expect(notificationLink({ ...base, kind: "request_approved", request_id: "r1" })).toBe("/requests/r1");
    expect(notificationLink({ ...base, kind: "expense_paid", expense_id: "x1" })).toBe("/expenses/x1");
    expect(notificationLink({ ...base, kind: "meeting_proposed", meeting_id: "m1" })).toBe("/meetings#m-m1");
    expect(notificationLink({ ...base, kind: "appraisal_scheduled", appraisal_cycle_id: "c1" })).toBe("/appraisal?cycle=c1");
    expect(notificationLink({ ...base, kind: "appraisal_self_submitted", appraisal_cycle_id: "c1" })).toBe("/appraisal?cycle=c1&person=a1");
    expect(notificationLink({ ...base, kind: "missed_punch_reminder", detail: "2026-12-10" })).toBe("/attendance?fix=2026-12-10#fix");
    expect(notificationLink({ ...base, kind: "something_new" })).toBe("/notifications");
  });
});

describe("notificationMessage", () => {
  it("describes appraisal and 1:1 notifications", () => {
    expect(
      notificationMessage({ ...base, kind: "appraisal_scheduled", cycle_fy: 2026, cycle_half: "H2", cycle_from: "2027-03-01", cycle_to: "2027-03-31" }),
    ).toBe("Appraisal H2 FY 2026-27 (Oct–Mar): reviews run 1 Mar – 31 Mar");
    expect(notificationMessage({ ...base, kind: "meeting_accepted", meeting_starts_at: "2026-12-14T10:30:00+05:30", meeting_minutes: 30 })).toMatch(
      /^Priya Shah accepted your 1:1 on Mon,? 14 Dec, 10:30/i,
    );
  });
  it("falls back to the request wording", () => {
    expect(notificationMessage({ ...base, kind: "request_submitted", request_kind: "wfh" })).toMatch(/^Priya Shah/);
  });
});

describe("notificationCategory", () => {
  it("groups appraisals and 1:1s together", () => {
    expect(notificationCategory("meeting_proposed")).toBe("growth");
    expect(notificationCategory("appraisal_closed")).toBe("growth");
    expect(notificationCategory("badge_awarded")).toBe("team");
  });
});
