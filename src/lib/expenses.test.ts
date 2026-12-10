import { describe, expect, it } from "vitest";
import { expensesCsv, formatInr, parseAmount, trackerSteps } from "./expenses";

describe("parseAmount", () => {
  it("accepts rupees with grouping, a ₹ sign or a comma decimal", () => {
    expect(parseAmount("1,250.50")).toEqual({ ok: true, value: 1250.5 });
    expect(parseAmount("₹ 450")).toEqual({ ok: true, value: 450 });
    expect(parseAmount("1250,5")).toEqual({ ok: true, value: 1250.5 });
    expect(parseAmount("1,25,000")).toEqual({ ok: true, value: 125000 });
  });

  it("rejects zero, too much, paise beyond two decimals and text", () => {
    expect(parseAmount("0").ok).toBe(false);
    expect(parseAmount("250000").ok).toBe(false);
    expect(parseAmount("10.555").ok).toBe(false);
    expect(parseAmount("ten").ok).toBe(false);
  });
});

describe("formatInr", () => {
  it("uses Indian grouping and only shows paise when there are some", () => {
    expect(formatInr(123456.5)).toBe("₹1,23,456.50");
    expect(formatInr(450)).toBe("₹450");
  });
});

describe("trackerSteps", () => {
  it("marks progress Submitted → Approved → Paid", () => {
    expect(trackerSteps("submitted").map((s) => s.state)).toEqual(["current", "todo", "todo"]);
    expect(trackerSteps("approved").map((s) => s.state)).toEqual(["done", "current", "todo"]);
    expect(trackerSteps("paid").map((s) => s.state)).toEqual(["done", "done", "done"]);
  });

  it("stops at Rejected or Cancelled", () => {
    expect(trackerSteps("rejected")).toEqual([
      { label: "Submitted", state: "done" },
      { label: "Rejected", state: "stopped" },
    ]);
  });
});

describe("expensesCsv", () => {
  it("writes readable categories, two-decimal amounts and escapes text", () => {
    const csv = expensesCsv([
      { employee_name: "Sneha Patil", email: "s@venxr.com", department: "Eng", category: "client_meeting", amount: 800, expense_date: "2026-12-09",
        description: "Lunch, with client", status: "paid", decided_by: "Rohan", paid_at: "2026-12-10T10:00:00Z", payment_reference: "NEFT 1" },
    ]);
    const line = csv.replace(/^﻿/, "").trim().split("\r\n")[1];
    expect(line).toBe('Sneha Patil,s@venxr.com,Eng,2026-12-09,Client meeting,800.00,"Lunch, with client",Paid,Rohan,2026-12-10,NEFT 1');
  });
});
