import type { LucideIcon } from "lucide-react";
import { Check, Sparkles } from "lucide-react";
import { Card, Chip } from "./ui";

/** Creative minimal preview card for upcoming modules in the Venxr People roadmap. */
export function NotBuilt({
  icon: Icon,
  title,
  module,
  points,
  note,
}: {
  icon: LucideIcon;
  title: string;
  module: string;
  points: string[];
  note: string;
}) {
  return (
    <Card className="relative overflow-hidden p-0">
      <div className="relative border-b border-lavender/80 bg-arctic/80 px-6 py-6">
        <div className="pointer-events-none absolute inset-0 bg-architectural-grid opacity-60" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-navy text-white shadow-sm shadow-navy/20">
              <Icon className="size-6" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight">{title}</h2>
              <p className="text-xs text-graphite/60">Upcoming module</p>
            </div>
          </div>
          <Chip tone="badge">
            <Sparkles className="size-3" strokeWidth={2} /> {module} · Roadmap
          </Chip>
        </div>

        {/* Minimal architectural preview skeleton */}
        <div className="relative mt-5 grid grid-cols-3 gap-2.5 opacity-80" aria-hidden>
          <div className="rounded-2xl bg-white p-3 ring-1 ring-lavender">
            <div className="h-2 w-10 rounded-full bg-lavender" />
            <div className="mt-2.5 h-4 w-14 rounded-full bg-navy/15" />
          </div>
          <div className="rounded-2xl bg-white p-3 ring-1 ring-lavender">
            <div className="h-2 w-12 rounded-full bg-lavender" />
            <div className="mt-2.5 h-4 w-10 rounded-full bg-sky/40" />
          </div>
          <div className="rounded-2xl bg-white p-3 ring-1 ring-lavender">
            <div className="h-2 w-8 rounded-full bg-lavender" />
            <div className="mt-2.5 h-4 w-12 rounded-full bg-lilac/40" />
          </div>
        </div>
      </div>

      <div className="px-6 py-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy/55">What&apos;s coming</p>
        <ul className="mt-3 flex flex-col gap-2.5">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-sm text-graphite/80">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-lavender/80 text-navy">
                <Check className="size-3" strokeWidth={2.5} />
              </span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 rounded-2xl bg-arctic px-4 py-3 text-xs leading-relaxed text-graphite/65 ring-1 ring-lavender/70">
          {note}
        </p>
      </div>
    </Card>
  );
}
