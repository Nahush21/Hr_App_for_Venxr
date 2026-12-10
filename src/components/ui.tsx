import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { initials } from "@/lib/format";
import type { Presence } from "@/lib/presence";
import { PresenceDot } from "./presence";

// Pick a variant instead of overriding colours with className: two conflicting
// Tailwind colours on one element have no guaranteed winner.
type ButtonVariant = "primary" | "secondary" | "ghost" | "onDark" | "accent" | "danger";

const BUTTON: Record<ButtonVariant, string> = {
  primary: "bg-navy text-white shadow-sm shadow-navy/15 hover:bg-navy/92 disabled:bg-navy/35",
  secondary: "bg-white text-navy ring-1 ring-periwinkle hover:bg-arctic hover:ring-navy/40 disabled:text-navy/40",
  ghost: "bg-transparent text-navy hover:bg-lavender/60 disabled:text-navy/40",
  // For navy cards: crisp white button, navy label.
  onDark: "bg-white text-navy shadow-md shadow-black/15 hover:bg-arctic disabled:bg-white/60",
  // Highlighted action on navy cards (Sky Blue is only used on dark backgrounds).
  accent: "bg-sky text-navy shadow-sm hover:bg-periwinkle disabled:bg-sky/60",
  danger: "bg-white text-[#a3202a] ring-1 ring-coral/60 hover:bg-coral/10 disabled:text-[#a3202a]/50",
};

export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-bold tracking-tight transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${BUTTON[variant]} ${className}`}
      {...props}
    />
  );
}

// Defaults step aside when the caller sets its own background, ring, or padding.
export function Card({
  className = "",
  interactive = false,
  children,
}: {
  className?: string;
  interactive?: boolean;
  children: ReactNode;
}) {
  const has = (prefix: string) => new RegExp(`(^|\\s)${prefix}-`).test(className);
  const defaults = [
    !has("bg") && "bg-white",
    !has("ring") && "ring-1 ring-lavender/90",
    !has("p") && !has("px") && "px-5",
    !has("p") && !has("py") && "py-5",
  ].filter(Boolean);
  return (
    <section
      className={`rounded-[1.75rem] shadow-venxr ${
        interactive ? "transition-all duration-200 hover:-translate-y-0.5 hover:ring-periwinkle" : ""
      } ${defaults.join(" ")} ${className}`}
    >
      {children}
    </section>
  );
}

const CHIP = {
  neutral: { pill: "bg-lavender/75 text-navy", dot: "bg-navy/50" },
  success: { pill: "bg-emerald/14 text-[#02664b]", dot: "bg-emerald" },
  danger: { pill: "bg-coral/18 text-[#a3202a]", dot: "bg-coral" },
  warning: { pill: "bg-amber/22 text-[#7a5a00]", dot: "bg-amber" },
  badge: { pill: "bg-lilac/25 text-navy", dot: "bg-lilac" },
};

export function Chip({
  tone = "neutral",
  dot = false,
  children,
}: {
  tone?: keyof typeof CHIP;
  dot?: boolean;
  children: ReactNode;
}) {
  const style = CHIP[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-tight ${style.pill}`}>
      {dot && <span className={`size-1.5 shrink-0 rounded-full ${style.dot}`} aria-hidden />}
      {children}
    </span>
  );
}

export function Avatar({
  name,
  src,
  size = 40,
  bg = "bg-lavender",
  presence,
}: {
  name: string;
  src?: string | null;
  size?: number;
  bg?: string;
  /** Today's status: adds the dot at the bottom right (see PresenceLegend). */
  presence?: Presence;
}) {
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) };
  const face = src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" style={style} className="shrink-0 rounded-full object-cover ring-1 ring-navy/10" />
  ) : (
    <span
      style={style}
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${bg} font-heading font-bold text-navy ring-1 ring-navy/5`}
    >
      {initials(name)}
    </span>
  );
  if (!presence) return face;
  const dot = Math.max(8, Math.round(size * 0.28));
  return (
    <span className="relative inline-flex shrink-0">
      {face}
      <span className="absolute bottom-0 right-0 inline-flex rounded-full bg-white p-[2px]">
        <PresenceDot status={presence} size={dot} />
      </span>
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-2 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-navy/50">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-bold tracking-tight sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-graphite/65">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 px-1">
      <h2 className="font-heading text-xs font-bold uppercase tracking-[0.14em] text-navy/55">{children}</h2>
      {right}
    </div>
  );
}

/** Placeholder for a slice that is planned but not built yet (slice = IMPLEMENTATION_MAP.md). */
export function ComingSoon({ icon: Icon, title, slice, children }: { icon: LucideIcon; title: string; slice: string; children: ReactNode }) {
  return (
    <Card className="relative overflow-hidden bg-white/80 px-6 py-8 text-center">
      <div className="pointer-events-none absolute inset-0 bg-architectural-grid opacity-50" aria-hidden />
      <div className="relative flex flex-col items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-lavender/80 text-navy ring-1 ring-periwinkle/60">
          <Icon className="size-6" strokeWidth={1.75} />
        </span>
        <div className="space-y-1">
          <h2 className="text-base font-bold">{title}</h2>
          <p className="mx-auto max-w-sm text-sm text-graphite/65">{children}</p>
        </div>
        <Chip tone="badge">Planned · {slice}</Chip>
      </div>
    </Card>
  );
}

export function ListLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-arctic">
      {children}
    </Link>
  );
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-lavender/80 py-3 text-sm last:border-0">
      <dt className="text-graphite/60">{label}</dt>
      <dd className="text-right font-medium text-graphite">{value || "—"}</dd>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-2xl bg-arctic text-navy/60 ring-1 ring-lavender">
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <p className="text-sm font-semibold text-navy">{title}</p>
      {subtitle && <p className="max-w-xs text-xs text-graphite/60">{subtitle}</p>}
    </div>
  );
}
