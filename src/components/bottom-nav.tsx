"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange, Clock, Home, MapPin } from "lucide-react";

const BASE_ITEMS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  { href: "/attendance", label: "Attendance", icon: Clock, match: (p: string) => p.startsWith("/attendance") },
  {
    href: "/requests",
    label: "Requests",
    icon: CalendarRange,
    match: (p: string) => ["/requests", "/leave", "/wfh", "/expenses"].some((r) => p === r || p.startsWith(`${r}/`)),
  },
];

const OFFICE_MANAGE_ITEM = {
  href: "/admin/offices",
  label: "Offices",
  icon: MapPin,
  match: (p: string) => p.startsWith("/admin/offices"),
};

/** Deep Navy mobile bottom bar that hides on scroll down and reappears on scroll up; hidden on desktop (`lg+`). */
export function BottomNav({ hidden = [], isSuperAdmin = false }: { hidden?: string[]; isSuperAdmin?: boolean }) {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);
  const lastY = useRef(0);

  useEffect(() => {
    setVisible(true);
    lastY.current = Math.max(window.scrollY, 0);

    const onScroll = () => {
      const y = Math.max(window.scrollY, 0);
      if (y < 24) {
        setVisible(true);
        lastY.current = y;
        return;
      }
      const delta = y - lastY.current;
      if (Math.abs(delta) < 8) return;
      setVisible(delta < 0);
      lastY.current = y;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const items = [
    ...BASE_ITEMS.filter((item) => !hidden.includes(item.href)),
    ...(isSuperAdmin ? [OFFICE_MANAGE_ITEM] : []),
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-20 rounded-t-[1.75rem] bg-navy px-4 pb-[calc(env(safe-area-inset-bottom)+0.65rem)] pt-2.5 shadow-[0_-8px_30px_rgba(5,5,69,0.18)] transition-transform duration-300 ease-out lg:hidden ${
        visible ? "translate-y-0" : "pointer-events-none translate-y-[calc(100%+1.5rem)]"
      }`}
    >
      <ul className={`mx-auto grid max-w-md items-center gap-2 ${items.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {items.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                tabIndex={visible ? undefined : -1}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-xs transition-all duration-150 ${
                  active
                    ? "bg-sky font-heading font-bold text-navy shadow-sm"
                    : "font-medium text-white/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="size-5 shrink-0" strokeWidth={active ? 2.1 : 1.85} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
