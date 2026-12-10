import { Bell } from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { SetupNotice } from "@/components/setup-notice";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { requireEmployee } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";

// Every screen depends on who is signed in.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  const hidden = [
    !isVisible(flags, "attendance", me.role) && "/attendance",
    !(isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role)) && "/requests",
  ].filter((h): h is string => Boolean(h));

  return (
    <div className="min-h-dvh pb-24">
      <header className="sticky top-0 z-10 border-b border-lavender bg-arctic/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Logo />
          {/* Notifications arrive with the leave module (S4). */}
          <span className="flex size-10 items-center justify-center rounded-full text-navy" aria-label="Notifications">
            <Bell className="size-5" strokeWidth={2} />
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-4">{children}</main>
      <BottomNav hidden={hidden} />
    </div>
  );
}
