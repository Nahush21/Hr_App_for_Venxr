import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

// Release check: which commit is live and whether the database answers.
export async function GET() {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";
  const started = Date.now();
  let db = "ok";
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const { error } = await supabase.rpc("is_registered_email", { p_email: "health-check@invalid.test" });
    if (error) db = `error: ${error.message}`;
  } catch (err) {
    db = `error: ${(err as Error).message}`;
  }
  return NextResponse.json(
    { ok: db === "ok", commit, db, db_ms: Date.now() - started, time: new Date().toISOString() },
    { status: db === "ok" ? 200 : 503 },
  );
}
