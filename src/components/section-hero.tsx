import Link from "next/link";
import { Bell, Users } from "lucide-react";
import { Sidebar, type SidebarExtras } from "@/components/sidebar";
import { Avatar } from "@/components/ui";

/**
 * Shared Deep Navy mobile hero header + clean desktop header for Attendance and Requests,
 * matching the Home dashboard & Venxr reference theme.
 */
export function SectionHero({
  title,
  subtitle,
  eyebrow,
  user,
  unread,
  extras,
  roomForOverlap = false,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  user: { name: string; photoUrl: string | null };
  unread: number;
  extras: SidebarExtras;
  roomForOverlap?: boolean;
}) {
  return (
    <section
      className={`relative -mx-4 -mt-5 rounded-b-[2rem] bg-navy px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] text-white lg:mx-0 lg:mt-0 lg:rounded-none lg:bg-transparent lg:p-0 lg:text-navy ${
        roomForOverlap ? "pb-24 lg:pb-0" : "pb-11 lg:pb-0"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="lg:hidden">
            <Sidebar extras={extras} tone="white" />
          </div>
          <Link href="/me" aria-label="My profile" className="shrink-0 lg:hidden">
            <Avatar name={user.name} src={user.photoUrl} size={40} bg="bg-sky" />
          </Link>
          <div className="min-w-0">
            {eyebrow && (
              <p className="hidden text-[11px] font-bold uppercase tracking-[0.16em] text-navy/50 lg:block">{eyebrow}</p>
            )}
            <h1 className="truncate text-xl font-bold tracking-tight text-white lg:text-2xl lg:text-navy">{title}</h1>
            {subtitle && <p className="hidden truncate text-sm text-graphite/65 lg:mt-0.5 lg:block">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/people"
            aria-label="People directory"
            className="flex size-10 items-center justify-center rounded-full bg-white/12 text-white ring-1 ring-white/15 transition-colors hover:bg-white/20 lg:bg-white lg:text-navy lg:ring-lavender lg:hover:ring-periwinkle"
          >
            <Users className="size-4" strokeWidth={2} />
          </Link>
          <Link
            href="/notifications"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            className="relative flex size-10 items-center justify-center rounded-full bg-white/12 text-white ring-1 ring-white/15 transition-colors hover:bg-white/20 lg:bg-white lg:text-navy lg:ring-lavender lg:hover:ring-periwinkle"
          >
            <Bell className="size-4" strokeWidth={2} />
            {unread > 0 && (
              <span className="absolute right-2 top-2 size-2 rounded-full bg-coral ring-2 ring-navy lg:right-1.5 lg:top-1.5 lg:ring-white" aria-hidden />
            )}
          </Link>
        </div>
      </div>
    </section>
  );
}
