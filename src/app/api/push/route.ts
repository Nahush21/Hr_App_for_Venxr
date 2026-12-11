import { NextResponse, type NextRequest } from "next/server";
import { notificationMessage, type NotificationDetail } from "@/lib/notifications";
import { sendPush, vapidKeys } from "@/lib/push-server";
import { createAdminClient } from "@/lib/supabase/admin";

// Called by the database (pg_net) when a notification is created: { id }.
// claim_push hands back a fresh, unread notification once, so a caller can only ever
// make the real recipient's own pop-up arrive a little early (decision-log #30).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const keys = await vapidKeys();
  if (!keys) return NextResponse.json({ sent: 0, reason: "push keys not set" }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const admin = createAdminClient();
  const { data } = await admin.rpc("claim_push", { p_id: id });
  const n = ((data ?? []) as (NotificationDetail & { recipient_id: string })[])[0];
  if (!n) return NextResponse.json({ sent: 0 });

  const { data: subs } = await admin.from("push_subscriptions").select("endpoint,p256dh,auth").eq("employee_id", n.recipient_id);
  const targets = subs ?? [];
  const gone = await sendPush(keys, targets, {
    title: "Venxr People",
    body: notificationMessage(n, n.recipient_id),
    url: `/n/${n.id}`,
    tag: n.id,
  });
  if (gone.length > 0) await admin.from("push_subscriptions").delete().in("endpoint", gone);
  return NextResponse.json({ sent: targets.length - gone.length });
}
