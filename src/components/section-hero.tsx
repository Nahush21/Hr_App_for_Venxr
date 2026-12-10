import { Sidebar, type SidebarExtras } from "@/components/sidebar";
import { TopBarActions } from "@/components/top-bar-actions";

/**
 * Shared Deep Navy mobile hero header + clean desktop header for Attendance and Requests
 * (Notifications, then Profile, at the top right like every other tab),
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
          <div className="min-w-0">
            {eyebrow && (
              <p className="hidden text-[11px] font-bold uppercase tracking-[0.16em] text-navy/50 lg:block">{eyebrow}</p>
            )}
            <h1 className="truncate text-xl font-bold tracking-tight text-white lg:text-2xl lg:text-navy">{title}</h1>
            {subtitle && <p className="hidden truncate text-sm text-graphite/65 lg:mt-0.5 lg:block">{subtitle}</p>}
          </div>
        </div>

        <TopBarActions unread={unread} user={user} tone="hero" />
      </div>
    </section>
  );
}
