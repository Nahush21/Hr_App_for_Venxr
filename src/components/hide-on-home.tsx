"use client";

import { usePathname } from "next/navigation";

const HERO_ROUTES = ["/", "/attendance", "/leave", "/wfh", "/expenses"];

/** Renders the generic sticky mobile top bar everywhere except pages that draw their own Deep Navy hero header. */
export function HideOnHome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return HERO_ROUTES.includes(pathname) ? null : <>{children}</>;
}
