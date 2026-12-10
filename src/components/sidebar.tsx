"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, ClipboardCheck, FileText, LogOut, Menu, MessagesSquare, Network, Search, Settings, Star, User, Users, X, type LucideIcon } from "lucide-react";
import { Logo } from "./logo";

export type SidebarExtras = { team: boolean; approvals: boolean; admin: boolean; badges: boolean };

const MAIN: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/org", label: "Org chart", icon: Network },
  { href: "/appraisal", label: "Appraisal", icon: Star },
  { href: "/chats", label: "Chats", icon: MessagesSquare },
  { href: "/me", label: "Profile", icon: User },
];

/** ☰ button + slide-in menu. Closes on navigation, Escape or tapping outside. */
export function Sidebar({ extras }: { extras: SidebarExtras }) {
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

  const main = [extras.badges && { href: "/badges", label: "Badges", icon: Award }, ...MAIN].filter(Boolean) as { href: string; label: string; icon: LucideIcon }[];

  const more = [
    extras.team && { href: "/team", label: "My team", icon: Users },
    extras.approvals && { href: "/approvals", label: "Approvals", icon: ClipboardCheck },
    { href: "/people", label: "People directory", icon: Search },
    extras.admin && { href: "/admin", label: "Admin", icon: Settings },
  ].filter(Boolean) as { href: string; label: string; icon: LucideIcon }[];

  const item = ({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-12 items-center gap-3 rounded-2xl px-3 text-sm ${active ? "bg-lavender font-bold text-navy" : "text-graphite hover:bg-arctic"}`}
        >
          <Icon className="size-5 text-navy" strokeWidth={2} /> {label}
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
        className="-ml-2 flex size-10 items-center justify-center rounded-full text-navy"
      >
        <Menu className="size-6" strokeWidth={2} />
      </button>
      {/* Portalled to <body>: the header's backdrop blur would otherwise trap a fixed panel inside it. */}
      {open &&
        createPortal(
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-navy/40" onClick={() => setOpen(false)} />
          <div
            ref={panel}
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-xl"
          >
            <div className="flex h-14 items-center justify-between px-4">
              <Logo />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex size-10 items-center justify-center rounded-full text-navy">
                <X className="size-5" strokeWidth={2} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3">
              <ul className="flex flex-col gap-1">{main.map(item)}</ul>
              {more.length > 0 && (
                <>
                  <p className="mt-4 px-3 pb-1 text-xs font-medium uppercase tracking-wide text-graphite/60">More</p>
                  <ul className="flex flex-col gap-1">{more.map(item)}</ul>
                </>
              )}
            </nav>
            <form action="/auth/signout" method="post" className="border-t border-lavender p-3">
              <button className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-sm text-graphite hover:bg-arctic">
                <LogOut className="size-5 text-navy" strokeWidth={2} /> Sign out
              </button>
            </form>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
