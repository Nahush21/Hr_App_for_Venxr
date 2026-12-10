import { NextResponse, type NextRequest } from "next/server";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { istDate } from "@/lib/format";
import { can } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { isIsoDate, teamCsv, type TeamRow } from "@/lib/team";
import { EMPLOYEE_COLUMNS, type Employee } from "@/lib/types";

// GET /attendance/team.csv?date=YYYY-MM-DD — the same rows team_day() shows on screen (AC-M1-11).
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return new NextResponse("Sign in first.", { status: 401 });

  const { data: me } = await supabase
    .from("employees")
    .select(EMPLOYEE_COLUMNS)
    .eq("auth_user_id", auth.claims.sub)
    .eq("active", true)
    .maybeSingle<Employee>();
  const flags = await getFeatureFlags();
  if (!me || !can(me.role, "viewTeam") || !isVisible(flags, "team", me.role)) {
    return new NextResponse("Team attendance isn't available to you.", { status: 403 });
  }

  const param = request.nextUrl.searchParams.get("date") ?? undefined;
  const date = isIsoDate(param) ? param : istDate();
  const { data, error } = await supabase.rpc("team_day", { p_date: date });
  if (error) return new NextResponse(`Couldn't build the export: ${error.message}`, { status: 500 });

  return new NextResponse(teamCsv((data ?? []) as TeamRow[], date), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="venxr-attendance-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
