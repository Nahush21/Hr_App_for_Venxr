// Issues temporary passwords (must be changed at first sign-in) and writes them to
// data/passwords-<time>.csv (git-ignored) for HR to hand out privately.
// Usage: npm run passwords -- --new                     every active employee who has never signed in
//        npm run passwords -- a@venxr.com b@venxr.com   these people (resets their current password)
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { generateTempPassword } from "../src/lib/password.ts";

const args = process.argv.slice(2);
const onlyNew = args.includes("--new");
const emails = args.filter((a) => a.includes("@")).map((a) => a.toLowerCase());
if (!onlyNew && emails.length === 0) {
  console.error("Usage: npm run passwords -- --new   |   npm run passwords -- <email> [email…]");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

let query = admin.from("employees").select("id,email,full_name,auth_user_id").eq("active", true).order("full_name");
query = onlyNew ? query.is("auth_user_id", null) : query.in("email", emails);
const { data: people, error } = await query;
if (error) throw error;
const missing = emails.filter((e) => !people.some((p) => p.email.toLowerCase() === e));
if (missing.length) console.error(`Not active employees (skipped): ${missing.join(", ")}`);
if (people.length === 0) {
  console.log("Nobody to set up.");
  process.exit(0);
}

const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
const loginByEmail = new Map(list.users.map((u) => [u.email?.toLowerCase(), u.id]));
const app_metadata = { must_change_password: true };
const rows = ["name,email,temporary_password"];

for (const p of people) {
  const password = generateTempPassword();
  const loginId = p.auth_user_id ?? loginByEmail.get(p.email.toLowerCase());
  const result = loginId
    ? await admin.auth.admin.updateUserById(loginId, { password, app_metadata })
    : await admin.auth.admin.createUser({ email: p.email, password, email_confirm: true, app_metadata });
  if (result.error) {
    console.error(`  ✗ ${p.email}: ${result.error.message}`);
    continue;
  }
  if (loginId && !p.auth_user_id) await admin.from("employees").update({ auth_user_id: loginId }).eq("id", p.id);
  rows.push(`"${p.full_name}",${p.email},${password}`);
  console.log(`  ✓ ${p.email}`);
}

const file = `data/passwords-${new Date().toISOString().replace(/[:.]/g, "-")}.csv`;
writeFileSync(file, rows.join("\n") + "\n", { mode: 0o600 });
console.log(`\n${rows.length - 1} temporary password(s) written to ${file}`);
console.log("Hand them out privately, then delete the file. Each person must choose a new password at first sign-in.");
