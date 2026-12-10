import { PRESENCE, PRESENCE_ORDER, type Presence } from "@/lib/presence";

/** Today's status dot; the label is read out and shown on hover. */
export function PresenceDot({ status, size = 10 }: { status: Presence; size?: number }) {
  const { label, dot } = PRESENCE[status];
  return <span role="img" aria-label={label} title={label} style={{ width: size, height: size }} className={`inline-block shrink-0 rounded-full ${dot}`} />;
}

/** What the dots mean. Shown wherever dots appear on a page. */
export function PresenceLegend({ className = "" }: { className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-graphite/70 ${className}`}>
      <span className="font-bold text-navy/60">Today:</span>
      {PRESENCE_ORDER.map((s) => (
        <span key={s} className="inline-flex items-center gap-1">
          <span aria-hidden className={`inline-block size-2 rounded-full ${PRESENCE[s].dot}`} /> {PRESENCE[s].label}
        </span>
      ))}
    </p>
  );
}
