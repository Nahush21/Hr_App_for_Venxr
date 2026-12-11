"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Bell,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  Home,
  LogOut,
  MapPin,
  Menu,
  Network,
  Search,
  Settings,
  Star,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "./logo";
import { BADGE_MENU_LABEL } from "@/lib/roles";
import { Avatar } from "./ui";

export type SidebarExtras = { team: boolean; approvals: boolean; admin: boolean; badges: false | "award" | "nominate"; offices?: boolean };

type NavItem = { href: string; label: string; icon: LucideIcon; match?: (p: string) => boolean };

const PRIMARY: NavItem[] = [
  { href: "/", label: "Home", icon: Home, match: (p) => p === "/" },
  { href: "/attendance", label: "Attendance", icon: Clock, match: (p) => p.startsWith("/attendance") },
  {
    href: "/requests",
    label: "Requests",
    icon: ClipboardList,
    match: (p) => ["/requests", "/leave", "/wfh", "/expenses"].some((r) => p === r || p.startsWith(`${r}/`)),
  },
];

const WORKSPACE_BASE: NavItem[] = [
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/org", label: "Org chart", icon: Network },
  { href: "/appraisal", label: "Appraisal", icon: Star },
  { href: "/meetings", label: "1:1 meetings", icon: CalendarClock },
];

function isActivePath(pathname: string, item: NavItem) {
  if (item.match) return item.match(pathname);
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function getWorkspaceItems(extras: SidebarExtras): NavItem[] {
  return [extras.badges && { href: "/badges", label: BADGE_MENU_LABEL[extras.badges], icon: Award }, ...WORKSPACE_BASE].filter(Boolean) as NavItem[];
}

function getMoreItems(extras: SidebarExtras): NavItem[] {
  return [
    { href: "/people", label: "People directory", icon: Search },
    extras.approvals && { href: "/approvals", label: "Approvals", icon: ClipboardCheck },
    extras.offices && { href: "/admin/offices", label: "Manage offices", icon: MapPin },
    extras.admin && { href: "/admin", label: "Admin", icon: Settings },
  ].filter(Boolean) as NavItem[];
}

/** Mobile ☰ button + crisp white slide-in drawer matching the Venxr People theme. */
export function Sidebar({ extras, tone = "navy" }: { extras: SidebarExtras; tone?: "navy" | "white" }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const workspace = getWorkspaceItems(extras);
  const more = getMoreItems(extras);

  const renderLink = (item: NavItem) => {
    const active = isActivePath(pathname, item);
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-11 items-center gap-3.5 rounded-2xl px-3.5 text-[15px] transition-colors ${
            active ? "bg-lavender/75 font-bold text-navy" : "font-normal text-graphite hover:bg-arctic hover:text-navy"
          }`}
        >
          <Icon className="size-5 shrink-0 text-navy" strokeWidth={1.85} />
          <span>{item.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className={`-ml-2 flex size-10 items-center justify-center rounded-full transition-colors ${
          tone === "white" ? "text-white hover:bg-white/15" : "text-navy hover:bg-lavender/60"
        }`}
      >
        <Menu className="size-5" strokeWidth={2} />
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
            <button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-navy/35 backdrop-blur-[2px] transition-opacity"
              onClick={() => setOpen(false)}
            />
            <div
              ref={panel}
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl"
            >
              <div className="flex h-16 items-center justify-between px-5">
                <Logo />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="flex size-9 items-center justify-center rounded-full text-navy transition-colors hover:bg-arctic"
                >
                  <X className="size-5" strokeWidth={1.9} />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-2">
                <ul className="flex flex-col gap-0.5">{workspace.map(renderLink)}</ul>
                <p className="mb-1.5 mt-5 px-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-graphite/55">More</p>
                <ul className="flex flex-col gap-0.5">{more.map(renderLink)}</ul>
              </nav>
              <form action="/auth/signout" method="post" className="border-t border-lavender/80 p-3">
                <button className="flex min-h-11 w-full items-center gap-3.5 rounded-2xl px-3.5 text-[15px] font-normal text-graphite transition-colors hover:bg-arctic hover:text-navy">
                  <LogOut className="size-5 text-navy" strokeWidth={1.85} /> Sign out
                </button>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Persistent minimal left navigation rail for desktop screens (`lg+`), matching the same clean Venxr theme. */
export function DesktopRail({
  extras,
  hidden = [],
  user,
  unread,
}: {
  extras: SidebarExtras;
  hidden?: string[];
  user: { name: string; designation: string | null; photoUrl: string | null };
  unread: number;
}) {
  const pathname = usePathname();
  const primary = PRIMARY.filter((i) => !hidden.includes(i.href));
  const workspace = getWorkspaceItems(extras);
  const more = getMoreItems(extras);

  const renderItem = (item: NavItem, badge?: number) => {
    const active = isActivePath(pathname, item);
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={`group flex h-10 items-center gap-3 rounded-2xl px-3.5 text-sm transition-colors ${
            active ? "bg-lavender/80 font-bold text-navy" : "font-normal text-graphite hover:bg-arctic hover:text-navy"
          }`}
        >
          <Icon className="size-[18px] shrink-0 text-navy" strokeWidth={active ? 2.1 : 1.8} />
          <span className="flex-1 truncate">{item.label}</span>
          {badge !== undefined && badge > 0 && (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-coral px-1.5 py-0.5 text-[10px] font-bold text-navy">
              {badge > 9 ? "9+" : badge}
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-lavender/90 bg-white lg:flex">
      <div className="flex h-16 items-center px-5">
        <Link href="/" aria-label="Venxr People home">
          <Logo />
        </Link>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="flex flex-col gap-0.5">
          {primary.map((item) => renderItem(item))}
          {renderItem({ href: "/notifications", label: "Notifications", icon: Bell }, unread)}
        </ul>

        <div className="my-3 border-t border-lavender/70" />
        <ul className="flex flex-col gap-0.5">{workspace.map((item) => renderItem(item))}</ul>

        <p className="mb-1.5 mt-5 px-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-graphite/55">More</p>
        <ul className="flex flex-col gap-0.5">{more.map((item) => renderItem(item))}</ul>
      </nav>

      <div className="border-t border-lavender/80 p-3">
        <div className="flex items-center gap-2 rounded-2xl bg-arctic/80 p-2 ring-1 ring-lavender/70">
          <Link href="/me" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 transition-colors hover:bg-white">
            <Avatar name={user.name} src={user.photoUrl} size={34} bg="bg-periwinkle" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-navy">{user.name}</p>
              <p className="truncate text-[11px] text-graphite/60">{user.designation ?? "Team member"}</p>
            </div>
          </Link>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="flex size-8 items-center justify-center rounded-xl text-navy/65 transition-colors hover:bg-coral/15 hover:text-[#a3202a]"
            >
              <LogOut className="size-4" strokeWidth={1.9} />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
