// Applies pending supabase/migrations/*.sql to the database in SUPABASE_DB_URL and
// records each one in ops.schema_migrations, so staging and production are tracked.
// Usage: npm run db:migrate             (apply pending)
//        npm run db:migrate -- --status  (list only)
//        npm run db:migrate -- --dry-run (apply pending + run every supabase/tests file
//                                         in ONE transaction, then roll it all back)
// Each file runs in its own transaction: it applies completely or not at all.
// A file whose first line is "-- migrate: commit-first" only adds enum values. Postgres
// can't use a new enum value in the transaction that added it, so --dry-run applies and
// records those files for real before its rolled-back transaction (adding an unused
// value changes no behaviour).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("Set SUPABASE_DB_URL in .env.local");
  process.exit(1);
}
const statusOnly = process.argv.includes("--status");
const dryRun = process.argv.includes("--dry-run");
const dir = "supabase/migrations";
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await db.connect();
// Pooler URLs share a host; the project ref is in the username (postgres.<ref>).
const host = new URL(url).username.split(".")[1] ?? new URL(url).hostname;

// ops is not exposed through the API, so this table never reaches the app.
await db.query(`
  create schema if not exists ops;
  revoke all on schema ops from anon, authenticated;
  create table if not exists ops.schema_migrations (
    name text primary key,
    applied_at timestamptz not null default now(),
    applied_by text not null default current_user
  );`);

// Databases set up before this runner existed already have 0001 (pasted by hand).
const { rows: recorded } = await db.query<{ name: string }>("select name from ops.schema_migrations");
if (recorded.length === 0) {
  const { rows } = await db.query("select to_regclass('public.employees') is not null as has_core");
  if (rows[0].has_core) {
    await db.query("insert into ops.schema_migrations (name) values ('0001_core.sql')");
    recorded.push({ name: "0001_core.sql" });
    console.log("Baseline: 0001_core.sql was applied by hand earlier; recorded it.");
  }
}

const done = new Set(recorded.map((r) => r.name));
const pending = files.filter((f) => !done.has(f));
console.log(`Database (project): ${host}`);
for (const f of files) console.log(`  ${done.has(f) ? "✓ applied" : "· pending"}  ${f}`);
if (statusOnly || pending.length === 0) {
  if (!statusOnly) console.log("Nothing to apply.");
  await db.end();
  process.exit(0);
}

const commitFirst = (f: string) => readFileSync(join(dir, f), "utf8").startsWith("-- migrate: commit-first");

if (dryRun) {
  for (const f of pending.filter(commitFirst)) {
    await db.query("begin");
    await db.query(readFileSync(join(dir, f), "utf8"));
    await db.query("insert into ops.schema_migrations (name) values ($1)", [f]);
    await db.query("commit");
    console.log(`  committed ${f} (enum values only; needed before the checks can use them)`);
  }
  const tests = readdirSync("supabase/tests").filter((f) => f.endsWith(".sql")).sort();
  const notices: string[] = [];
  db.on("notice", (n) => notices.push(n.message ?? ""));
  let failed = false;
  await db.query("begin");
  try {
    for (const f of pending.filter((f) => !commitFirst(f))) {
      await db.query(readFileSync(join(dir, f), "utf8"));
      console.log(`  dry-run applied ${f}`);
    }
    for (const t of tests) {
      // Test files wrap themselves in begin/rollback; here they share the outer transaction.
      const sql = readFileSync(join("supabase/tests", t), "utf8").replace(/^\s*(begin|rollback);\s*$/gim, "");
      notices.length = 0;
      await db.query(`savepoint t; ${sql}; reset role; rollback to savepoint t;`);
      console.log(`  ${notices.includes("ALL CHECKS PASSED") ? "✓" : "✗ (no ALL CHECKS PASSED)"} ${t}`);
      if (!notices.includes("ALL CHECKS PASSED")) failed = true;
    }
  } catch (err) {
    failed = true;
    console.error(`  ✗ ${(err as Error).message}`);
  } finally {
    await db.query("rollback");
    await db.end();
  }
  const kept = pending.some(commitFirst) ? " (except the enum values committed above)" : "";
  console.log(failed ? `DRY RUN FAILED — nothing was changed${kept}.` : `DRY RUN PASSED — nothing was changed${kept}. Apply for real with: npm run db:migrate`);
  process.exit(failed ? 1 : 0);
}

for (const f of pending) {
  try {
    await db.query("begin");
    await db.query(readFileSync(join(dir, f), "utf8"));
    await db.query("insert into ops.schema_migrations (name) values ($1)", [f]);
    await db.query("commit");
    console.log(`Applied ${f}`);
  } catch (err) {
    await db.query("rollback");
    console.error(`Failed on ${f} — rolled back, nothing from this file was kept:\n  ${(err as Error).message}`);
    await db.end();
    process.exit(1);
  }
}
await db.end();
console.log("Done. Now run: npm run test:db");
