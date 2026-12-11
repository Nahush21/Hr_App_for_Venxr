// Moves people from their test/personal email to their real one (decision-log #33).
// The sign-in account and the employee record change together, so the password,
// history, balances and role all stay. Editing the email only in Admin would lock
// the person out, because their sign-in would keep the old address.
//
// Usage: npm run emails:switch -- --template                  writes data/email-switch.csv (old_email filled in)
//        npm run emails:switch -- data/email-switch.csv --dry-run   checks the file, changes nothing
//        npm run emails:switch -- data/email-switch.csv             switches
// File columns: old_email,new_email. Rows with an empty new_email are skipped.
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const template = args.includes("--template");
const dryRun = args.includes("--dry-run");
const file = args.find((a) => !a.startsWith("--"));
if (!template && !file) {
  console.error("Usage: npm run emails:switch -- --template | <file.csv> [--dry-run]");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

const { data: people, error } = await db.from("employees").select("id,email,full_name,auth_user_id").order("full_name");
if (error) throw error;
const byEmail = new Map(people.map((p) => [p.email.toLowerCase(), p]));

if (template) {
  const out = "data/email-switch.csv";
  writeFileSync(out, ["old_email,new_email,full_name", ...people.map((p) => `${p.email},,"${p.full_name}"`)].join("\n") + "\n", { mode: 0o600 });
  console.log(`Wrote ${out} with ${people.length} people. Fill in new_email, then run with --dry-run.`);
  process.exit(0);
}

const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
const problems: string[] = [];
const moves: { id: string; name: string; authId: string | null; from: string; to: string }[] = [];
const seen = new Set<string>();
readFileSync(file!, "utf8")
  .split(/\r?\n/)
  .slice(1)
  .forEach((line, i) => {
    const [oldRaw = "", newRaw = ""] = line.split(",");
    const from = oldRaw.trim().toLowerCase();
    const to = newRaw.trim().toLowerCase();
    const row = i + 2;
    if (!from || !to) return;
    const person = byEmail.get(from);
    if (!person) return problems.push(`row ${row}: nobody has ${from}`);
    if (!EMAIL.test(to)) return problems.push(`row ${row}: ${to} isn't an email address`);
    if (byEmail.has(to) && to !== from) return problems.push(`row ${row}: ${to} already belongs to ${byEmail.get(to)!.full_name}`);
    if (seen.has(to)) return problems.push(`row ${row}: ${to} is used twice in the file`);
    seen.add(to);
    if (to !== from) moves.push({ id: person.id, name: person.full_name, authId: person.auth_user_id, from, to });
  });

if (problems.length) {
  console.error(`Nothing switched. Fix these ${problems.length} problem(s) in ${file}:`);
  for (const p of problems) console.error(`  • ${p}`);
  process.exit(1);
}
console.log(`${moves.length} email(s) to switch:`);
for (const m of moves) console.log(`  ${m.name}: ${m.from} → ${m.to}${m.authId ? "" : " (hasn't signed in yet)"}`);
if (dryRun || moves.length === 0) process.exit(0);

let failed = 0;
for (const m of moves) {
  if (m.authId) {
    const { error: authError } = await db.auth.admin.updateUserById(m.authId, { email: m.to, email_confirm: true });
    if (authError) {
      failed++;
      console.error(`  ✗ ${m.name}: sign-in not changed (${authError.message})`);
      continue;
    }
  }
  const { error: rowError } = await db.from("employees").update({ email: m.to }).eq("id", m.id);
  if (rowError) {
    failed++;
    console.error(`  ✗ ${m.name}: employee record not changed (${rowError.message})`);
    if (m.authId) await db.auth.admin.updateUserById(m.authId, { email: m.from, email_confirm: true });
    continue;
  }
  console.log(`  ✓ ${m.name}: now signs in as ${m.to} (same password)`);
}
console.log(failed ? `\n${failed} failed; the rest switched.` : "\nAll switched. Passwords didn't change.");
process.exit(failed ? 1 : 0);
