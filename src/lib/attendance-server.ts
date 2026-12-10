import "server-only";
import { REG_WINDOW_DAYS, type Session } from "./attendance";
import { istDate } from "./format";
import { createClient } from "./supabase/server";

const COLUMNS = "id,work_date,mode,check_in_at,check_out_at,status,minutes,auto_checked_out,offices(name)";

type Row = Omit<Session, "office_name"> & { offices: { name: string } | null };
const toSession = ({ offices, ...s }: Row): Session => ({ ...s, office_name: offices?.name ?? null });

/** Today's sessions, last 14 days history, and full current-month/30d window for summary stats. */
export async function getMyAttendance(employeeId: string, days = 14) {
  const supabase = await createClient();
  const today = istDate();
  const historyFrom = istDate(new Date(Date.now() - days * 86400000));
  const monthStart = `${today.slice(0, 7)}-01`;
  const fetchFrom = monthStart < historyFrom ? monthStart : historyFrom;

  const { data } = await supabase
    .from("attendance_sessions")
    .select(COLUMNS)
    .eq("employee_id", employeeId)
    .gte("work_date", fetchFrom)
    .order("check_in_at", { ascending: false })
    .returns<Row[]>();
  const sessions = (data ?? []).map(toSession);
  return {
    today: sessions.filter((s) => s.work_date === today || s.status === "open"),
    history: sessions.filter((s) => s.work_date >= historyFrom && s.work_date !== today && s.status !== "open"),
    all: sessions,
  };
}

/** The monthly regularisation cap and this person's own pending + approved requests per month. */
export async function getRegularisationLimit(employeeId: string) {
  const supabase = await createClient();
  const from = istDate(new Date(Date.now() - REG_WINDOW_DAYS * 86400000));
  const [settings, requests] = await Promise.all([
    supabase
      .from("company_settings")
      .select("regularisations_per_month")
      .maybeSingle<{ regularisations_per_month: number | null }>(),
    supabase
      .from("requests")
      .select("start_date")
      .eq("requester_id", employeeId)
      .eq("kind", "regularisation")
      .is("created_by", null)
      .in("status", ["pending", "approved"])
      .gte("start_date", `${from.slice(0, 7)}-01`)
      .returns<{ start_date: string }[]>(),
  ]);
  const used: Record<string, number> = {};
  for (const r of requests.data ?? []) {
    const month = r.start_date.slice(0, 7);
    used[month] = (used[month] ?? 0) + 1;
  }
  return { cap: settings.data?.regularisations_per_month ?? null, used };
}

/** Whether this person has approved WFH today (full or half day): check-in then works anywhere. */
export async function hasWfhToday(employeeId: string): Promise<boolean> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("request_days")
    .select("day,requests!inner(kind,status,requester_id)", { count: "exact", head: true })
    .eq("requests.requester_id", employeeId)
    .eq("requests.kind", "wfh")
    .eq("requests.status", "approved")
    .eq("day", istDate());
  return (count ?? 0) > 0;
}
