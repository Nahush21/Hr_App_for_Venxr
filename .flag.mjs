import pg from "pg";
const c = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } }); await c.connect();
await c.query("update feature_flags set enabled = $1 where key = 'badges'", [process.argv[2] === "on"]);
console.log("badges flag", process.argv[2]); await c.end();
