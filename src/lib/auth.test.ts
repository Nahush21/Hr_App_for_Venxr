import { describe, expect, it } from "vitest";
import { ALLOWED_GOOGLE_DOMAIN, isAllowedGoogleDomain, isGoogleAuthClaims, oauthErrorMessage } from "./auth";

describe("isAllowedGoogleDomain", () => {
  it("accepts @venxr.tech emails case-insensitively", () => {
    expect(ALLOWED_GOOGLE_DOMAIN).toBe("venxr.tech");
    expect(isAllowedGoogleDomain("harshal@venxr.tech")).toBe(true);
    expect(isAllowedGoogleDomain("  Neha.Joshi@VENXR.TECH ")).toBe(true);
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
    expect(oauthErrorMessage("domain")).toContain("@venxr.tech");
    expect(oauthErrorMessage("not_registered")).toContain("Ask HR");
    expect(oauthErrorMessage("oauth", "Email x is not registered with Venxr People")).toContain("Ask HR");
    expect(oauthErrorMessage("provider_disabled")).toContain("Supabase");
    expect(oauthErrorMessage(null)).toBeNull();
  });
});
