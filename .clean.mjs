import pg from "pg";
const c = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } }); await c.connect();
await c.query("delete from badge_awards where citation like 'E2E %'");
await c.query("delete from badge_nominations where citation like 'E2E %'");
await c.query("delete from badges where name like 'E2E %'");
console.log("cleaned"); await c.end();
