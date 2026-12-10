import { describe, expect, it } from "vitest";
import { FEATURE_DEFAULTS, isVisible } from "./features";

describe("isVisible", () => {
  const off = { ...FEATURE_DEFAULTS };
  const on = { ...FEATURE_DEFAULTS, attendance: true };

  it("hides a switched-off feature from everyone except the super-admin", () => {
    expect(isVisible(off, "attendance", "employee")).toBe(false);
    expect(isVisible(off, "attendance", "admin")).toBe(false);
    expect(isVisible(off, "attendance", "super_admin")).toBe(true);
  });

  it("shows a switched-on feature to everyone", () => {
    expect(isVisible(on, "attendance", "employee")).toBe(true);
  });

  it("starts with every feature off", () => {
    expect(Object.values(FEATURE_DEFAULTS).every((v) => v === false)).toBe(true);
  });
});
