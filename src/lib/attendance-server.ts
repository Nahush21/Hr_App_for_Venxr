import "server-only";
import type { Session } from "./attendance";
import { istDate } from "./format";
import { createClient } from "./supabase/server";

const COLUMNS = "id,work_date,mode,check_in_at,check_out_at,status,minutes,auto_checked_out,offices(name)";

type Row = Omit<Session, "office_name"> & { offices: { name: string } | null };
const toSession = ({ offices, ...s }: Row): Session => ({ ...s, office_name: offices?.name ?? null });

/** Today's sessions plus any still-open session (RLS: own rows only for this query). */
export async function getMyAttendance(employeeId: string, days = 14) {
  const supabase = await createClient();
  const today = istDate();
  const from = istDate(new Date(Date.now() - days * 86400000));
  const { data } = await supabase
    .from("attendance_sessions")
    .select(COLUMNS)
    .eq("employee_id", employeeId)
    .gte("work_date", from)
    .order("check_in_at", { ascending: false })
    .returns<Row[]>();
  const sessions = (data ?? []).map(toSession);
  return {
    today: sessions.filter((s) => s.work_date === today || s.status === "open"),
    history: sessions.filter((s) => s.work_date !== today && s.status !== "open"),
  };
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
