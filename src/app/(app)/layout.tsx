import Link from "next/link";
import { Bell } from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { SetupNotice } from "@/components/setup-notice";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { requireEmployee } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

// Every screen depends on who is signed in.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const [me, flags, unread] = await Promise.all([requireEmployee(), getFeatureFlags(), unreadCount()]);
  const hidden = [
    !isVisible(flags, "attendance", me.role) && "/attendance",
    !isVisible(flags, "leave", me.role) && "/leave",
    !isVisible(flags, "wfh", me.role) && "/wfh",
  ].filter((h): h is string => Boolean(h));

  return (
    <div className="min-h-dvh pb-24">
      <header className="sticky top-0 z-10 border-b border-lavender bg-arctic/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Logo />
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
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-4">{children}</main>
      <BottomNav hidden={hidden} />
    </div>
  );
}

async function unreadCount(): Promise<number> {
  const supabase = await createClient();
  // RLS limits notifications to the signed-in person's own.
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}
