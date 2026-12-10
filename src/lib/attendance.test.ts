import { describe, expect, it } from "vitest";
import { checkResultMessage, dayProgress, formatDuration, formatHm, WORKDAY_MINUTES, workedMinutes, type Session } from "./attendance";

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
