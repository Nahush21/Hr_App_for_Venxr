import Link from "next/link";
import { Bell } from "lucide-react";
import { Avatar } from "./ui";

const BUTTON = {
  // Deep Navy hero on phones, clean white header on desktop (Home, Attendance, Requests).
  hero: "bg-white/12 text-white ring-1 ring-white/15 hover:bg-white/20 lg:bg-white lg:text-navy lg:ring-lavender lg:hover:ring-periwinkle",
  // The light sticky header every other tab uses.
  plain: "bg-white text-navy ring-1 ring-lavender hover:ring-periwinkle",
};
const DOT = {
  hero: "ring-navy lg:ring-white",
  plain: "ring-white",
};

/** Top right of every tab, always in this order: Notifications, then Profile. */
export function TopBarActions({
  unread,
  user,
  tone = "plain",
}: {
  unread: number;
  user: { name: string; photoUrl: string | null };
  tone?: "hero" | "plain";
}) {
  return (
    <div className="flex items-center gap-2">
      <Link
        href="/notifications"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className={`relative flex size-10 items-center justify-center rounded-full transition-colors ${BUTTON[tone]}`}
      >
        <Bell className="size-4" strokeWidth={2} />
        {unread > 0 && <span className={`absolute right-2 top-2 size-2 rounded-full bg-coral ring-2 ${DOT[tone]}`} aria-hidden />}
      </Link>
      <Link href="/me" aria-label="My profile" className="shrink-0 rounded-full transition-transform active:scale-95">
        <Avatar name={user.name} src={user.photoUrl} size={40} bg="bg-sky" />
      </Link>
    </div>
  );
}
