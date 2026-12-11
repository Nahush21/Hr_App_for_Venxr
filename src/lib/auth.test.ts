import { describe, expect, it } from "vitest";
import { ALLOWED_GOOGLE_DOMAINS, isAllowedGoogleDomain, isGoogleAuthClaims, oauthErrorMessage } from "./auth";

describe("isAllowedGoogleDomain", () => {
  it("accepts @venxr.tech and @venxr.io emails case-insensitively", () => {
    expect(ALLOWED_GOOGLE_DOMAINS).toEqual(["venxr.tech", "venxr.io"]);
    expect(isAllowedGoogleDomain("harshal@venxr.tech")).toBe(true);
    expect(isAllowedGoogleDomain("  Neha.Joshi@VENXR.TECH ")).toBe(true);
    expect(isAllowedGoogleDomain("harshal@venxr.io")).toBe(true);
    expect(isAllowedGoogleDomain("Neha@VENXR.IO")).toBe(true);
  });

  it("rejects look-alikes of venxr.io", () => {
    expect(isAllowedGoogleDomain("a@evil-venxr.io")).toBe(false);
    expect(isAllowedGoogleDomain("a@venxr.io.com")).toBe(false);
    expect(isAllowedGoogleDomain("a@vexr.io")).toBe(false);
    expect(isAllowedGoogleDomain("a@sub.venxr.io")).toBe(false);
  });

  it("rejects personal, subdomain-spoofed, or malformed emails", () => {
    expect(isAllowedGoogleDomain("harshal@gmail.com")).toBe(false);
    expect(isAllowedGoogleDomain("harshal@venxr.com")).toBe(false);
    expect(isAllowedGoogleDomain("harshal@evil-venxr.tech")).toBe(false);
    expect(isAllowedGoogleDomain("harshal@venxr.tech.com")).toBe(false);
    expect(isAllowedGoogleDomain("@venxr.tech")).toBe(false);
    expect(isAllowedGoogleDomain(null)).toBe(false);
    expect(isAllowedGoogleDomain("")).toBe(false);
  });
});

describe("isGoogleAuthClaims", () => {
  it("detects google provider from app_metadata", () => {
    expect(isGoogleAuthClaims({ app_metadata: { provider: "google" } })).toBe(true);
    expect(isGoogleAuthClaims({ app_metadata: { provider: "email", providers: ["email", "google"] } })).toBe(true);
    expect(isGoogleAuthClaims({ app_metadata: { provider: "email", providers: ["email"] } })).toBe(false);
    expect(isGoogleAuthClaims(undefined)).toBe(false);
  });
});

describe("oauthErrorMessage", () => {
  it("maps domain, registration, and provider errors cleanly", () => {
    expect(oauthErrorMessage("domain")).toBe("Only @venxr.tech or @venxr.io Google accounts can sign in.");
    expect(oauthErrorMessage("not_registered")).toContain("Ask HR");
    expect(oauthErrorMessage("oauth", "Email x is not registered with Venxr People")).toContain("Ask HR");
    expect(oauthErrorMessage("provider_disabled")).toContain("Supabase");
    expect(oauthErrorMessage("oauth", "access_denied: blocked")).toContain("(access_denied: blocked)");
    expect(oauthErrorMessage("oauth")).toBe("Google sign-in didn't complete. Please try again.");
    expect(oauthErrorMessage(null)).toBeNull();
  });
});
