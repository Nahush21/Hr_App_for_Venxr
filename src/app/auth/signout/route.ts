import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  // Stop this device's pop-ups going to the person signing out (decision-log #30).
  const endpoint = request.cookies.get("vp_push")?.value;
  if (endpoint) await supabase.rpc("remove_push_subscription", { p_endpoint: decodeURIComponent(endpoint) });
  await supabase.auth.signOut();
  const response = NextResponse.redirect(new URL("/login", request.url), { status: 303 });
  response.cookies.delete("vp_push");
  return response;
}
