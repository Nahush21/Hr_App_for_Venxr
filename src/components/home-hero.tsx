import Image from "next/image";
import Link from "next/link";
import { Bell, User } from "lucide-react";
import { Sidebar, type SidebarExtras } from "@/components/sidebar";
import { Avatar } from "@/components/ui";
import { todayLabel } from "@/lib/format";

/**
 * Responsive Home header:
 * - Mobile (< lg): Deep Navy (#050545) header with Venxr People mark, notification bell, profile icon, and greeting row.
 * - Desktop (lg+): Clean greeting header paired with the left sidebar rail.
 */
export function HomeHero({
  name,
  designation,
  photoUrl,
  unread,
  extras,
  roomForCard = false,
}: {
  name: string;
  designation?: string | null;
  photoUrl: string | null;
  unread: number;
  roomForCard?: boolean;
  extras: SidebarExtras;
}) {
  const firstName = name.split(" ")[0];

  return (
    <section
      className={`relative -mx-4 -mt-5 rounded-b-[2rem] bg-navy px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] text-white lg:mx-0 lg:mt-0 lg:rounded-none lg:bg-transparent lg:p-0 lg:text-navy ${
        roomForCard ? "pb-28 lg:pb-0" : "pb-7 lg:pb-0"
      }`}
    >
      {/* Mobile top bar */}
      <div className="flex h-12 items-center justify-between gap-2 lg:hidden">
        <div className="flex items-center gap-2">
          <Sidebar extras={extras} tone="white" />
          <Link href="/" className="inline-flex items-center gap-2 font-heading text-white">
            <Image src="/brand/venxr-mark-white.png" alt="" width={26} height={26} priority />
            <span className="inline-flex items-baseline gap-1.5">
              <span className="text-xl font-bold tracking-tight">venxr</span>
              <span className="text-sm font-medium text-white/85">People</span>
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/notifications"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            className="relative flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/12"
          >
            <Bell className="size-5" strokeWidth={1.9} />
            {unread > 0 && (
              <span className="absolute right-2 top-2 size-2.5 rounded-full bg-coral ring-2 ring-navy" aria-hidden />
            )}
          </Link>
          <Link
            href="/me"
            aria-label="My profile"
            className="flex size-9 items-center justify-center rounded-full bg-white text-navy shadow-sm"
          >
            <User className="size-4" strokeWidth={2.2} />
          </Link>
        </div>
      </div>

      {/* Greeting row */}
      <div className="mt-4 flex items-center gap-3.5 lg:mt-0">
        <Link href="/me" aria-label="My profile" className="shrink-0">
          <Avatar name={name} src={photoUrl} size={48} bg="bg-periwinkle" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight text-white lg:text-2xl lg:text-navy">
            Hi, {firstName}
          </h1>
          <p className="truncate text-xs text-white/80 lg:text-sm lg:text-graphite/65">
            {designation || todayLabel()}
          </p>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/notifications"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            className="relative flex size-10 items-center justify-center rounded-full bg-white text-navy ring-1 ring-lavender transition-colors hover:ring-periwinkle"
          >
            <Bell className="size-5" strokeWidth={1.9} />
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-navy">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
        </div>
      </div>
    </section>
  );
}
