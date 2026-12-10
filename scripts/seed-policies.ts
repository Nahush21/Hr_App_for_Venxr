// Publishes the starter policies in supabase/seed/policies/ to Documents (M6).
// Skips any title that's already published, so it's safe to run again.
// Usage: npm run policies:seed
// To change a policy's text: edit its .html, then
//   soffice --headless --convert-to pdf --outdir supabase/seed/policies supabase/seed/policies/<name>.html
// and upload the new PDF from the app (Documents → policy → Upload a new version).
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const STARTERS = [
  { file: "leave-policy.pdf", title: "Leave policy", category: "leave", summary: "Casual 12 and Sick 10 days a year, proration, applying and approval" },
  { file: "attendance-policy.pdf", title: "Attendance and regularisation policy", category: "attendance", summary: "Check-in rules, missed punches, fixing a day and who approves" },
  { file: "wfh-policy.pdf", title: "Work from home policy", category: "wfh", summary: "Monthly WFH limit, applying and what's expected on a WFH day" },
  { file: "expense-policy.pdf", title: "Expense reimbursement policy", category: "expenses", summary: "What can be claimed, receipts, the 90-day limit and payment" },
  { file: "code-of-conduct.pdf", title: "Code of conduct", category: "conduct", summary: "Respect, honesty, confidentiality and raising concerns" },
  { file: "hr-handbook.pdf", title: "Employee handbook", category: "handbook", summary: "How Venxr People works, roles, your working day and time off" },
];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const effective = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const { data: existing, error } = await admin.from("policies").select("title");
if (error) throw error;
const taken = new Set((existing ?? []).map((p) => p.title.trim().toLowerCase()));

for (const s of STARTERS) {
  if (taken.has(s.title.toLowerCase())) {
    console.log(`skip     ${s.title} (already published)`);
    continue;
  }
  const path = `${randomUUID()}.pdf`;
  const bytes = readFileSync(new URL(`../supabase/seed/policies/${s.file}`, import.meta.url));
  const { error: upErr } = await admin.storage.from("policies").upload(path, bytes, { contentType: "application/pdf" });
  if (upErr) throw new Error(`${s.file}: ${upErr.message}`);
  const { error: rpcErr } = await admin.rpc("publish_policy", {
    p_policy: null,
    p_title: s.title,
    p_category: s.category,
    p_summary: s.summary,
    p_effective: effective,
    p_path: path,
    p_notes: null,
  });
  if (rpcErr) {
    await admin.storage.from("policies").remove([path]);
    throw new Error(`${s.title}: ${rpcErr.message}`);
  }
  console.log(`publish  ${s.title}`);
}
