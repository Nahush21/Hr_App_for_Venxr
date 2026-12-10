// Dev/testing only: prints a sign-in code for a registered employee WITHOUT sending
// an email, so testing isn't blocked by email rate limits.
// Usage: npm run login-code -- kalenahush+dev@gmail.com
// Uses the service-role key, so it only works on a laptop that has .env.local.
// The code is valid for one sign-in, like an emailed one.
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run login-code -- <registered email>");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

const { data: registered, error: rpcError } = await admin.rpc("is_registered_email", { p_email: email });
if (rpcError) throw rpcError;
if (!registered) {
  console.error(`${email} is not an active employee. Add them first.`);
  process.exit(1);
}

const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
if (error) {
  console.error(`Could not create a code: ${error.message}`);
  process.exit(1);
}
console.log(`Sign-in code for ${email}: ${data.properties.email_otp}`);
