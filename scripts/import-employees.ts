// Usage: npm run import:employees -- data/employees.csv [--dry-run]
// Upserts employees by email, then sets reporting lines. Safe to re-run after HR edits the sheet.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parseEmployeesCsv } from "../src/lib/employees-csv.ts";

const file = process.argv[2];
const dryRun = process.argv.includes("--dry-run");
if (!file) {
  console.error("Usage: npm run import:employees -- <file.csv> [--dry-run]");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

const { data: existing, error: readError } = await db.from("employees").select("id,email");
if (readError) throw readError;

const { rows, errors } = parseEmployeesCsv(
  readFileSync(file, "utf8"),
  existing.map((e) => e.email),
);
if (errors.length) {
  console.error(`Not imported — fix these ${errors.length} problem(s) in ${file}:`);
  for (const e of errors) console.error(`  • ${e}`);
  process.exit(1);
}

const byRole = rows.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.role]: (acc[r.role] ?? 0) + 1 }), {});
console.log(`${rows.length} valid rows`, byRole);
if (dryRun) process.exit(0);

const { data: upserted, error: upsertError } = await db
  .from("employees")
  .upsert(
    rows.map((r) => ({
      email: r.email,
      full_name: r.full_name,
      designation: r.designation,
      department: r.department,
      role: r.role,
      joining_date: r.joining_date,
      phone: r.phone,
      active: true,
    })),
    { onConflict: "email" },
  )
  .select("id,email");
if (upsertError) throw upsertError;

const idByEmail = new Map([...existing, ...upserted].map((e) => [e.email.toLowerCase(), e.id]));
for (const r of rows) {
  const managerId = r.manager_email ? idByEmail.get(r.manager_email) : null;
  const { error } = await db.from("employees").update({ manager_id: managerId }).eq("email", r.email);
  if (error) throw new Error(`${r.email}: ${error.message}`);
}
console.log(`Imported ${rows.length} employees with reporting lines.`);
