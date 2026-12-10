import "server-only";
import type { Half, RequestKind, RequestStatus } from "./requests";
import { createClient } from "./supabase/server";

export type RequestRow = {
  id: string;
  kind: RequestKind;
  status: RequestStatus;
  reason: string;
  start_date: string;
  end_date: string;
  half: Half;
  days: number;
  decision_comment: string | null;
  decided_at: string | null;
  created_at: string;
  awaiting_reply: boolean;
  requester_id: string;
  /** null = filed by the requester; HR's id for a direct attendance correction. */
  created_by: string | null;
  reg_check_in_at: string | null;
  reg_check_out_at: string | null;
  leave_type: { name: string } | null;
  requester: { id: string; full_name: string; photo_url: string | null; manager_id: string | null } | null;
  decider: { full_name: string } | null;
};

const COLUMNS =
  "id,kind,status,reason,start_date,end_date,half,days,decision_comment,decided_at,created_at,awaiting_reply,requester_id,created_by," +
  "reg_check_in_at,reg_check_out_at," +
  "leave_type:leave_types(name)," +
  "requester:employees!requests_requester_id_fkey(id,full_name,photo_url,manager_id)," +
  "decider:employees!requests_decided_by_fkey(full_name)";

/** This person's requests of one kind, newest first. */
export async function getMyRequests(employeeId: string, kind: RequestKind, limit = 30) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("requests")
    .select(COLUMNS)
    .eq("requester_id", employeeId)
    .eq("kind", kind)
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<RequestRow[]>();
  return data ?? [];
}

/** One request with its thread. RLS returns nothing if the viewer may not see it. */
export async function getRequest(id: string) {
  const supabase = await createClient();
  const { data: request } = await supabase.from("requests").select(COLUMNS).eq("id", id).maybeSingle<RequestRow>();
  if (!request) return null;
  const [messages, canDecide] = await Promise.all([
    supabase
      .from("request_messages")
      .select("id,body,created_at,author_id,author:employees(full_name)")
      .eq("request_id", id)
      .order("created_at")
      .returns<{ id: string; body: string; created_at: string; author_id: string | null; author: { full_name: string } | null }[]>(),
    supabase.rpc("can_decide", { p_request_id: id }),
  ]);
  return { request, messages: messages.data ?? [], canDecide: canDecide.data === true };
}
