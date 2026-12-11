import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { formatDate, istDate } from "@/lib/format";
import { getHolidays } from "@/lib/holidays-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { AddHolidayForm, RemoveHolidayButton } from "./holiday-forms";

/** HR's company holiday list (checklist M2-S2): leave and WFH days skip these dates. */
export default async function HolidaysPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const me = await requireEmployee();
  if (!can(me.role, "manageLeave")) redirect("/");
  const today = istDate();
  const thisYear = Number(today.slice(0, 4));
  const raw = Number((await searchParams).year);
  const year = Number.isInteger(raw) && raw >= thisYear - 1 && raw <= thisYear + 2 ? raw : thisYear;
  const holidays = await getHolidays(`${year}-01-01`, `${year}-12-31`);

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <div className="flex flex-col gap-3">
        <Link
          href="/admin"
          className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/50"
        >
          <ChevronLeft className="size-3.5" strokeWidth={2.2} /> Admin
        </Link>
        <PageHeader
          eyebrow="Policy Setup"
          title="Holidays"
          subtitle="Company holidays show on everyone's calendar and don't count as leave or WFH days."
        />
      </div>

      <Card>
        <h2 className="mb-3 font-bold">Add a holiday</h2>
        <AddHolidayForm min={`${thisYear - 1}-01-01`} max={`${thisYear + 2}-12-31`} />
      </Card>

      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-bold">
            {year} · {holidays.length} {holidays.length === 1 ? "holiday" : "holidays"}
          </h2>
          <nav aria-label="Year" className="flex gap-1 text-xs font-bold">
            {[thisYear, thisYear + 1].map((y) => (
              <Link
                key={y}
                href={y === thisYear ? "/admin/holidays" : `/admin/holidays?year=${y}`}
                aria-current={y === year ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 ring-1 ${y === year ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-lavender hover:bg-arctic"}`}
              >
                {y}
              </Link>
            ))}
          </nav>
        </div>
        {holidays.length === 0 ? (
          <p className="py-3 text-sm text-graphite/65">No holidays for {year} yet. Add them above.</p>
        ) : (
          <ul className="divide-y divide-lavender/70">
            {holidays.map((h) => (
              <li key={h.day} className={`flex items-center gap-3 py-2.5 ${h.day < today ? "opacity-60" : ""}`}>
                <span className="w-28 shrink-0 text-sm font-semibold text-navy">
                  {formatDate(`${h.day}T00:00:00+05:30`, { weekday: "short", day: "numeric", month: "short" })}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-graphite">{h.name}</span>
                <RemoveHolidayButton day={h.day} name={h.name} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-graphite/60">
          Leave or WFH already applied for a new holiday isn&apos;t changed. The person can cancel and apply again to get the day back.
        </p>
      </Card>
    </div>
  );
}
