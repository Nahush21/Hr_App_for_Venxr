import { PartyPopper } from "lucide-react";
import { Card } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { Holiday } from "@/lib/holidays-server";

/** The next few company holidays, on the Leave and WFH pages (leave days skip them). */
export function UpcomingHolidays({ holidays, today }: { holidays: Holiday[]; today: string }) {
  const next = holidays.filter((h) => h.day >= today).slice(0, 6);
  return (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
        <PartyPopper className="size-4 text-coral" strokeWidth={2} /> Upcoming holidays
      </h2>
      {next.length === 0 ? (
        <p className="text-sm text-graphite/65">HR hasn&apos;t added any upcoming holidays yet.</p>
      ) : (
        <ul className="divide-y divide-lavender/70">
          {next.map((h) => (
            <li key={h.day} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="font-medium text-navy">{h.name}</span>
              <span className="shrink-0 text-graphite/65">{formatDate(`${h.day}T00:00:00+05:30`, { weekday: "short", day: "numeric", month: "short" })}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11px] text-graphite/55">Holidays don&apos;t count as leave or WFH days.</p>
    </Card>
  );
}
