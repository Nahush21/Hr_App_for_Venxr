import { describe, expect, it } from "vitest";
import { ALLOWED_GOOGLE_DOMAINS, isAllowedGoogleDomain, isGoogleAuthClaims, oauthErrorMessage } from "./auth";

describe("isAllowedGoogleDomain", () => {
  it("accepts @venxr.tech and @venanalytics.io emails case-insensitively", () => {
    expect(ALLOWED_GOOGLE_DOMAINS).toEqual(["venxr.tech", "venanalytics.io"]);
    expect(isAllowedGoogleDomain("harshal@venxr.tech")).toBe(true);
    expect(isAllowedGoogleDomain("  Neha.Joshi@VENXR.TECH ")).toBe(true);
    expect(isAllowedGoogleDomain("harshal@venanalytics.io")).toBe(true);
    expect(isAllowedGoogleDomain("Neha@VenAnalytics.IO")).toBe(true);
  });

  it("rejects the old and look-alike domains", () => {
    expect(isAllowedGoogleDomain("a@venxr.io")).toBe(false);
    expect(isAllowedGoogleDomain("a@venxr.in")).toBe(false);
    expect(isAllowedGoogleDomain("a@evil-venanalytics.io")).toBe(false);
    expect(isAllowedGoogleDomain("a@venanalytics.io.com")).toBe(false);
    expect(isAllowedGoogleDomain("a@sub.venanalytics.io")).toBe(false);
    expect(isAllowedGoogleDomain("a@venanalytics.com")).toBe(false);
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
    const onlyCompany = "Only @venxr.tech or @venanalytics.io Google accounts can sign in.";
    expect(oauthErrorMessage("domain")).toBe(onlyCompany);
    expect(oauthErrorMessage("oauth", "server_error: Database error saving new user")).toBe(onlyCompany);
    expect(oauthErrorMessage("not_registered")).toContain("Ask HR");
    expect(oauthErrorMessage("oauth", "Email x is not registered with Venxr People")).toContain("Ask HR");
    expect(oauthErrorMessage("provider_disabled")).toContain("Supabase");
    expect(oauthErrorMessage("oauth", "access_denied: blocked")).toContain("(access_denied: blocked)");
    expect(oauthErrorMessage("oauth")).toBe("Google sign-in didn't complete. Please try again.");
    expect(oauthErrorMessage(null)).toBeNull();
  });
});
