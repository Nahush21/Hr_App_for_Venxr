import { describe, expect, it } from "vitest";
import {
  checkResultMessage,
  regularisationLimitProblem,
  dayProgress,
  formatDuration,
  formatHm,
  summarizeAttendance,
  WEEKLY_TARGET_MINUTES,
  weekStartIst,
  WORKDAY_MINUTES,
  workedMinutes,
  type Session,
} from "./attendance";

const base: Omit<Session, "id" | "status" | "minutes" | "check_in_at"> = {
  work_date: "2026-12-10",
  mode: "office",
  check_out_at: null,
};

describe("workedMinutes", () => {
  const now = new Date("2026-12-10T10:00:00Z");

  it("adds closed sessions and the running one", () => {
    const sessions: Session[] = [
      { ...base, id: "a", status: "closed", minutes: 120, check_in_at: "2026-12-10T03:00:00Z" },
      { ...base, id: "b", status: "open", minutes: 0, check_in_at: "2026-12-10T09:15:30Z" },
    ];
    expect(workedMinutes(sessions, now)).toBe(120 + 44);
  });

  it("counts missed punches as zero and regularised sessions in full", () => {
    const sessions: Session[] = [
      { ...base, id: "a", status: "missed_punch", minutes: 0, check_in_at: "2026-12-10T03:00:00Z" },
      { ...base, id: "b", status: "regularised", minutes: 480, check_in_at: "2026-12-10T03:00:00Z" },
    ];
    expect(workedMinutes(sessions, now)).toBe(480);
  });

  it("never goes negative if the phone clock is behind", () => {
    const sessions: Session[] = [{ ...base, id: "a", status: "open", minutes: 0, check_in_at: "2026-12-10T10:05:00Z" }];
    expect(workedMinutes(sessions, now)).toBe(0);
  });
});

describe("formatHm", () => {
  it("formats hours:minutes", () => {
    expect(formatHm(0)).toBe("0:00");
    expect(formatHm(5)).toBe("0:05");
    expect(formatHm(125)).toBe("2:05");
    expect(formatHm(600)).toBe("10:00");
  });
});

describe("formatDuration", () => {
  it("reads like the card: 4h 32m", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(22)).toBe("22m");
    expect(formatDuration(272)).toBe("4h 32m");
    expect(formatDuration(540)).toBe("9h");
    expect(formatDuration(-5)).toBe("0m");
  });
});

describe("dayProgress", () => {
  it("is the share of a 9-hour day, capped at 1", () => {
    expect(dayProgress(0)).toBe(0);
    expect(dayProgress(270)).toBe(0.5);
    expect(dayProgress(WORKDAY_MINUTES)).toBe(1);
    expect(dayProgress(700)).toBe(1);
  });
});

describe("checkResultMessage", () => {
  it("explains a refusal with distance and office", () => {
    expect(checkResultMessage({ ok: false, code: "outside", distance_m: 1200, office_name: "Pune office" })).toBe(
      "You're 1.2 km from Pune office. Check in when you're at the office, or request WFH.",
    );
  });

  it("reports minutes on check-out", () => {
    expect(checkResultMessage({ ok: true, code: "closed", minutes: 90, today_minutes: 210 })).toBe(
      "Checked out. 1:30 this session, 3:30 today.",
    );
  });

  it("falls back to the server message", () => {
    expect(checkResultMessage({ ok: false, code: "consent", message: "Allow location use for attendance first." })).toBe(
      "Allow location use for attendance first.",
    );
  });
});

describe("summarizeAttendance (Option 1 weekly + monthly metrics)", () => {
  it("computes Monday week start in IST and period stats", () => {
    // 2026-12-11 is Friday; Monday is 2026-12-07.
    expect(weekStartIst("2026-12-11")).toBe("2026-12-07");

    const now = new Date("2026-12-11T05:30:00Z"); // 11:00 IST
    const sessions: Session[] = [
      // 04:00Z = 09:30 IST (on time), closed 510m
      { id: "1", work_date: "2026-12-08", mode: "office", status: "closed", minutes: 510, check_in_at: "2026-12-08T04:00:00Z", check_out_at: "2026-12-08T12:30:00Z" },
      // 05:15Z = 10:45 IST (late > 10:30), WFH, closed 480m
      { id: "2", work_date: "2026-12-09", mode: "wfh", status: "closed", minutes: 480, check_in_at: "2026-12-09T05:15:00Z", check_out_at: "2026-12-09T13:15:00Z" },
      // Missed punch
      { id: "3", work_date: "2026-12-10", mode: "office", status: "missed_punch", minutes: 0, check_in_at: "2026-12-10T04:00:00Z", check_out_at: null },
      // Open today since 10:00 IST (60m by 11:00 IST)
      { id: "4", work_date: "2026-12-11", mode: "office", status: "open", minutes: 0, check_in_at: "2026-12-11T04:30:00Z", check_out_at: null },
    ];

    const s = summarizeAttendance(sessions, "2026-12-11", now);
    expect(s.todayMinutes).toBe(60);
    expect(s.weekMinutes).toBe(510 + 480 + 60);
    expect(s.weekTargetMinutes).toBe(WEEKLY_TARGET_MINUTES);
    expect(s.presentDays).toBe(3); // 08, 09, 11 (missed_punch excluded from presentDays)
    expect(s.wfhDays).toBe(1);
    expect(s.missedCount).toBe(1);
    expect(s.onTimePct).toBe(67); // 2 of 3 check-ins <= 10:30 IST
  });
});

describe("regularisationLimitProblem", () => {
  it("allows a request while the month has room or there is no cap", () => {
    expect(regularisationLimitProblem(null, { "2026-12": 9 }, "2026-12-03")).toBeNull();
    expect(regularisationLimitProblem(3, { "2026-12": 2 }, "2026-12-03")).toBeNull();
    expect(regularisationLimitProblem(3, { "2026-12": 3 }, "2026-11-30")).toBeNull();
  });

  it("explains a full month by the month of the day being fixed", () => {
    expect(regularisationLimitProblem(3, { "2026-12": 3 }, "2026-12-03")).toBe(
      "You've used all 3 regularisations for December. Ask HR if this day still needs fixing.",
    );
    expect(regularisationLimitProblem(1, { "2026-11": 1 }, "2026-11-30")).toMatch(/^You've used all 1 regularisation for November/);
  });
});
