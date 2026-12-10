import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { initials } from "@/lib/format";

// Pick a variant instead of overriding colours with className: two conflicting
// Tailwind colours on one element have no guaranteed winner.
type ButtonVariant = "primary" | "secondary" | "onDark" | "accent" | "danger";

const BUTTON: Record<ButtonVariant, string> = {
  primary: "bg-navy text-white hover:bg-navy/90 disabled:bg-navy/40",
  secondary: "bg-white text-navy border border-navy/30 hover:border-navy disabled:text-navy/40",
  // For navy cards: white button, navy label.
  onDark: "bg-white text-navy hover:bg-lavender disabled:bg-white/60",
  // Highlighted action on navy cards (Sky Blue is only used on dark backgrounds).
  accent: "bg-sky text-navy hover:bg-periwinkle disabled:bg-sky/60",
  danger: "bg-white text-[#a3202a] border border-coral hover:bg-coral/10 disabled:text-[#a3202a]/50",
};

export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-bold transition-colors disabled:cursor-not-allowed ${BUTTON[variant]} ${className}`}
      {...props}
    />
  );
}

// The defaults step aside when the caller sets its own background, ring or padding: with both
// `bg-white` and `bg-navy` on one element, Tailwind's CSS order (not the class order) decides,
// and the navy check-in card rendered white-on-white.
export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  const has = (prefix: string) => new RegExp(`(^|\\s)${prefix}-`).test(className);
  const defaults = [
    !has("bg") && "bg-white",
    !has("ring") && "ring-1 ring-lavender",
    !has("p") && !has("px") && "px-4",
    !has("p") && !has("py") && "py-4",
  ].filter(Boolean);
  return <section className={`rounded-3xl shadow-sm ${defaults.join(" ")} ${className}`}>{children}</section>;
}

const CHIP = {
  neutral: "bg-lavender text-navy",
  success: "bg-emerald/15 text-[#02664b]",
  danger: "bg-coral/20 text-[#a3202a]",
  warning: "bg-amber/25 text-[#7a5a00]",
  badge: "bg-lilac/30 text-navy",
};

export function Chip({ tone = "neutral", children }: { tone?: keyof typeof CHIP; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${CHIP[tone]}`}>{children}</span>;
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" style={style} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span style={style} aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full bg-periwinkle font-heading font-bold text-navy">
      {initials(name)}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-graphite/70">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

/** Placeholder for a slice that is planned but not built yet (slice = IMPLEMENTATION_MAP.md). */
export function ComingSoon({ icon: Icon, title, slice, children }: { icon: LucideIcon; title: string; slice: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-lavender">
        <Icon className="size-7 text-navy" strokeWidth={2} />
      </span>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="max-w-xs text-sm text-graphite/70">{children}</p>
      <Chip>Coming in {slice}</Chip>
    </Card>
  );
}

export function ListLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl px-2 py-3 hover:bg-arctic">
      {children}
    </Link>
  );
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-lavender py-3 text-sm last:border-0">
      <dt className="text-graphite/70">{label}</dt>
      <dd className="text-right font-medium text-graphite">{value || "—"}</dd>
    </div>
  );
}
