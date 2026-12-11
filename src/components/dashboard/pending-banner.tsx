import Link from "next/link";
import { CheckCircle2, ChevronRight, ClipboardCheck, Hourglass } from "lucide-react";
import { BANNER_TITLE, type BannerAudience, type BannerItem } from "@/lib/pending";

/** Home banner: what's waiting for this person's decision and which of their own requests are still open. */
export function PendingBanner({ audience, waiting, mine }: { audience: BannerAudience; waiting: BannerItem[] | null; mine: BannerItem[] | null }) {
  const waitingTotal = (waiting ?? []).reduce((n, i) => n + i.count, 0);
  const mineTotal = (mine ?? []).reduce((n, i) => n + i.count, 0);
  const urgent = waitingTotal > 0;
  const clear = waitingTotal + mineTotal === 0;

  return (
    <section
      aria-label={BANNER_TITLE[audience]}
      className={`rounded-[1.75rem] p-4 shadow-venxr ring-1 sm:p-5 ${urgent ? "bg-amber/15 ring-amber/45" : "bg-white ring-lavender/90"}`}
    >
      <div className="flex items-center gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${urgent ? "bg-amber/30" : clear ? "bg-emerald/15" : "bg-lavender/75"} text-navy`}>
          {clear ? <CheckCircle2 className="size-5 text-[#02664b]" strokeWidth={2} /> : urgent ? <ClipboardCheck className="size-5" strokeWidth={2} /> : <Hourglass className="size-5" strokeWidth={2} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-sm font-bold text-navy">
            {BANNER_TITLE[audience]}
            {!clear && <span className="ml-1.5 tabular-nums text-navy/60">({waitingTotal + mineTotal})</span>}
          </h2>
          <p className="truncate text-xs text-graphite/65">
            {clear
              ? waiting
                ? "Nothing is waiting for you, and none of your requests are open."
                : "None of your requests are waiting for a decision."
              : urgent
                ? `${waitingTotal} waiting for you`
                : `${mineTotal} of your requests ${mineTotal === 1 ? "is" : "are"} waiting for a decision`}
          </p>
        </div>
        {urgent && (
          <Link href={waiting?.find((i) => i.count > 0)?.href ?? "/approvals"} className="hidden shrink-0 rounded-full bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy/92 sm:inline-flex">
            Review
          </Link>
        )}
      </div>

      {!clear && (
        <div className={`mt-3 grid gap-3 ${waiting && mine && waitingTotal > 0 && mineTotal > 0 ? "sm:grid-cols-2" : ""}`}>
          {waiting && waitingTotal > 0 && <Group title="Waiting for you" items={waiting} />}
          {mine && mineTotal > 0 && <Group title="Your requests" items={mine} />}
        </div>
      )}
    </section>
  );
}

function Group({ title, items }: { title: string; items: BannerItem[] }) {
  return (
    <div>
      <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wider text-navy/55">{title}</p>
      <ul className="flex flex-col gap-1">
        {items.map((i) => (
          <li key={i.label}>
            <Link href={i.href} className="group flex items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 text-xs ring-1 ring-lavender/80 transition-colors hover:bg-white hover:ring-periwinkle">
              <span className="font-semibold text-navy">{i.label}</span>
              <span className="flex items-center gap-1">
                <span className="rounded-full bg-navy px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">{i.count}</span>
                <ChevronRight className="size-3.5 text-navy/50 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
