import { NextResponse, type NextRequest } from "next/server";
import { notificationLink, type NotificationDetail } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

// A tapped pop-up lands here: mark that notification read and open its detail.
// my_notifications only ever returns the signed-in person's own notifications.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_notifications", { p_limit: 1, p_id: id });
  const n = ((data ?? []) as NotificationDetail[])[0];
  if (!n) return NextResponse.redirect(new URL("/notifications", request.url));
  await supabase.rpc("mark_notifications_read", { p_ids: [n.id] });
  return NextResponse.redirect(new URL(notificationLink(n), request.url));
}
