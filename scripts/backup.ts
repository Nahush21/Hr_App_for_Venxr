// Exports every app table to backups/<timestamp>/<table>.json (git-ignored).
// Run before each production migration and after onboarding (see IMPLEMENTATION_MAP.md).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("Set SUPABASE_DB_URL in .env.local");
  process.exit(1);
}
const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await db.connect();

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const project = new URL(url).username.split(".")[1] ?? "db";
const out = join("backups", `${project}-${stamp}`);
mkdirSync(out, { recursive: true });

const { rows: tables } = await db.query<{ name: string }>(
  "select table_name as name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1",
);
for (const { name } of tables) {
  const { rows } = await db.query(`select * from public.${pg.escapeIdentifier(name)}`);
  writeFileSync(join(out, `${name}.json`), JSON.stringify(rows, null, 2));
  console.log(`  ${name}: ${rows.length} rows`);
}
await db.end();
console.log(`Backup written to ${out}`);
