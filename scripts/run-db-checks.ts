// Runs every supabase/tests/*.sql file against the database in SUPABASE_DB_URL.
// Each file rolls itself back and must emit the notice "ALL CHECKS PASSED".
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("Set SUPABASE_DB_URL (Supabase → Connect → Session pooler URI) in .env.local");
  process.exit(1);
}

const dir = "supabase/tests";
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
let failed = 0;

for (const file of files) {
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  const notices: string[] = [];
  client.on("notice", (n) => notices.push(n.message ?? ""));
  await client.connect();
  try {
    await client.query(readFileSync(join(dir, file), "utf8"));
    if (notices.includes("ALL CHECKS PASSED")) {
      console.log(`✓ ${file}`);
    } else {
      failed++;
      console.error(`✗ ${file}: finished without "ALL CHECKS PASSED"`);
    }
  } catch (err) {
    failed++;
    console.error(`✗ ${file}: ${(err as Error).message}`);
    await client.query("rollback").catch(() => {});
  } finally {
    await client.end();
  }
}

console.log(`${files.length - failed}/${files.length} database check files passed`);
process.exit(failed ? 1 : 0);
