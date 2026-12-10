import { describe, expect, it } from "vitest";
import { greeting, initials, istDate } from "./format";

describe("format", () => {
  it("builds initials from up to two names", () => {
    expect(initials("Asha  Rao Kumar")).toBe("AR");
    expect(initials("mina")).toBe("M");
  });

  it("greets by IST time of day", () => {
    expect(greeting(new Date("2026-12-10T03:00:00Z"))).toBe("Good morning"); // 08:30 IST
    expect(greeting(new Date("2026-12-10T09:00:00Z"))).toBe("Good afternoon"); // 14:30 IST
    expect(greeting(new Date("2026-12-10T14:00:00Z"))).toBe("Good evening"); // 19:30 IST
  });
});

describe("istDate", () => {
  it("uses the Indian calendar date, not UTC", () => {
    expect(istDate(new Date("2026-12-10T19:00:00Z"))).toBe("2026-12-11"); // 00:30 IST next day
    expect(istDate(new Date("2026-12-10T18:00:00Z"))).toBe("2026-12-10"); // 23:30 IST
  });
});
