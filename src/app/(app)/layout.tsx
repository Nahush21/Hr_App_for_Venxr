import Link from "next/link";
import { Bell } from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";
import { GeofenceWatcher } from "@/components/geofence-watcher";
import { Logo } from "@/components/logo";
import { SetupNotice } from "@/components/setup-notice";
import { Sidebar } from "@/components/sidebar";
import { Avatar } from "@/components/ui";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

// Every screen depends on who is signed in.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const [me, flags, unread] = await Promise.all([requireEmployee(), getFeatureFlags(), unreadCount()]);
  const requestsOn = isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role);
  const hidden = [!isVisible(flags, "attendance", me.role) && "/attendance"].filter((h): h is string => Boolean(h));
  const watch = isVisible(flags, "attendance", me.role) ? await openOfficeSession(me.id) : null;

  return (
    <div className="min-h-dvh pb-24">
      <header className="sticky top-0 z-10 border-b border-lavender bg-arctic/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-1">
            <Sidebar
              extras={{
                team: can(me.role, "viewTeam"),
                approvals: requestsOn && can(me.role, "approveRequests"),
                admin: can(me.role, "manageEmployees"),
                badges: isVisible(flags, "badges", me.role),
              }}
            />
            <Logo />
          </div>
          <div className="flex items-center gap-1">
            <Link
              href="/notifications"
              className="relative flex size-10 items-center justify-center rounded-full text-navy"
              aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            >
              <Bell className="size-5" strokeWidth={2} />
              {unread > 0 && (
                <span className="absolute right-0.5 top-0.5 flex min-w-5 items-center justify-center rounded-full bg-coral px-1 text-[11px] font-bold text-navy">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            <Link href="/me" aria-label="My profile" className="flex size-10 items-center justify-center rounded-full">
              <Avatar name={me.full_name} src={me.photo_url} size={32} />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-4">{children}</main>
      <BottomNav hidden={hidden} />
      {watch && <GeofenceWatcher sessionId={watch.sessionId} offices={watch.offices} />}
    </div>
  );
}

async function unreadCount(): Promise<number> {
  const supabase = await createClient();
  // RLS limits notifications to the signed-in person's own.
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}

/** The running office session (if any) and the office geofences, for auto check-out. */
async function openOfficeSession(employeeId: string) {
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("attendance_sessions")
    .select("id")
    .eq("employee_id", employeeId)
    .eq("status", "open")
    .eq("mode", "office")
    .maybeSingle();
  if (!session) return null;
  const { data: offices } = await supabase.from("offices").select("latitude,longitude,radius_m");
  return { sessionId: session.id as string, offices: offices ?? [] };
}
