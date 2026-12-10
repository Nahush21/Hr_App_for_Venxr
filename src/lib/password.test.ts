import { describe, expect, it } from "vitest";
import { generateTempPassword, passwordProblem } from "./password";

describe("passwordProblem", () => {
  it("accepts letters + numbers of 8 or more", () => {
    expect(passwordProblem("venxr2026")).toBeNull();
  });

  it("rejects short, letters-only, digits-only and over-long passwords", () => {
    expect(passwordProblem("ab12")).toMatch(/at least 8/);
    expect(passwordProblem("onlyletters")).toMatch(/letters and numbers/);
    expect(passwordProblem("12345678")).toMatch(/letters and numbers/);
    expect(passwordProblem("a1".repeat(40))).toMatch(/at most 72/);
  });

  it("rejects passwords containing the email name", () => {
    expect(passwordProblem("meera1234", "meera@venxr.com")).toMatch(/email name/);
  });
});

describe("generateTempPassword", () => {
  it("makes three dash-separated groups that pass the rules", () => {
    for (let i = 0; i < 50; i++) {
      const p = generateTempPassword();
      expect(p).toMatch(/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
      expect(passwordProblem(p)).toBeNull();
      expect(p).not.toMatch(/[0O1lI]/);
    }
  });
});
