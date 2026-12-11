// Publishes one policy PDF to Documents (M6). If a live policy with --replace (or --title)
// exists, the PDF becomes its next version and the old one stays under Previous versions;
// otherwise a new policy is created. Employees can only read policies; only HR publishes.
// Usage: npm run policies:publish -- <file.pdf> --title "Employee leave policy" --effective 2026-11-26
//          [--replace "Leave policy"] [--category leave] [--summary "…"] [--notes "…"]
// Real company PDFs stay out of git (*.pdf is ignored); this repo is public.
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const file = args[0];
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? null : (args[i + 1] ?? null);
};
const title = opt("title");
const effective = opt("effective");
if (!file?.toLowerCase().endsWith(".pdf") || !title || !effective || !/^\d{4}-\d{2}-\d{2}$/.test(effective)) {
  console.error('Usage: npm run policies:publish -- <file.pdf> --title "…" --effective YYYY-MM-DD [--replace "old title"] [--category …] [--summary "…"] [--notes "…"]');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

const match = (opt("replace") ?? title).trim().toLowerCase();
const { data: live, error } = await admin.from("policies").select("id,title,category").eq("active", true);
if (error) throw error;
const existing = (live ?? []).find((p) => p.title.trim().toLowerCase() === match) ?? null;
if (!existing && !opt("category")) {
  console.error(`No live policy called "${match}". Pass --category to create a new one.`);
  process.exit(1);
}

const path = `${randomUUID()}.pdf`;
const { error: upErr } = await admin.storage.from("policies").upload(path, readFileSync(file), { contentType: "application/pdf" });
if (upErr) throw new Error(`${file}: ${upErr.message}`);
const { error: rpcErr } = await admin.rpc("publish_policy", {
  p_policy: existing?.id ?? null,
  p_title: title,
  p_category: opt("category") ?? existing?.category,
  p_summary: opt("summary"),
  p_effective: effective,
  p_path: path,
  p_notes: opt("notes"),
});
if (rpcErr) {
  await admin.storage.from("policies").remove([path]);
  throw new Error(`${title}: ${rpcErr.message}`);
}
console.log(existing ? `new version  ${existing.title} → ${title}` : `published    ${title}`);
