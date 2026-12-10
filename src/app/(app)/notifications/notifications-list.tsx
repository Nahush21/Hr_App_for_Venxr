"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, Bell, Cake, CalendarClock, ChevronRight, MessageCircleQuestion, Receipt, Wallet } from "lucide-react";
import { Card, Chip, EmptyState } from "@/components/ui";
import { formatDate, formatTime } from "@/lib/format";
import { notificationText, type Half, type RequestKind } from "@/lib/requests";

export type NotificationRow = {
  id: string;
  kind: string;
  read_at: string | null;
  created_at: string;
  request_id: string | null;
  actor_id: string | null;
  actor_name: string | null;
  request_kind: RequestKind | null;
  leave_type: string | null;
  start_date: string | null;
  end_date: string | null;
  half: Half;
  expense_id: string | null;
  expense_amount: number | null;
  badge_award_id: string | null;
  badge_name: string | null;
  event_date: string | null;
  detail: string | null;
  question_body: string | null;
};

type FilterKey = "all" | "requests" | "team" | "payroll" | "expenses";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "requests", label: "Leave & Questions" },
  { key: "team", label: "Birthdays & Badges" },
  { key: "payroll", label: "Salary & Attendance" },
  { key: "expenses", label: "Expenses" },
];

function categoryOf(n: NotificationRow): Exclude<FilterKey, "all"> {
  if (n.kind === "birthday_today" || n.kind.startsWith("badge_")) return "team";
  if (n.kind === "payslip_published" || n.kind === "salary_window_open" || n.kind === "missed_punch_reminder" || n.kind === "attendance_corrected") return "payroll";
  if (n.kind.startsWith("expense_")) return "expenses";
  return "requests";
}

function linkFor(n: NotificationRow): string {
  if (n.kind === "birthday_today") return n.actor_id ? `/people/${n.actor_id}` : "/people";
  if (n.kind === "payslip_published" || n.kind === "salary_window_open") return "/me";
  if (n.kind === "missed_punch_reminder") return n.detail ? `/attendance?fix=${n.detail}#fix` : "/attendance#fix";
  if (n.badge_award_id) return "/badges";
  if (n.expense_id) return `/expenses/${n.expense_id}`;
  if (n.request_id) return `/requests/${n.request_id}`;
  return "#";
}

function iconFor(n: NotificationRow) {
  if (n.kind === "birthday_today") return { Icon: Cake, cls: "bg-coral/15 text-coral" };
  if (n.kind === "request_question" || n.kind === "request_reply") return { Icon: MessageCircleQuestion, cls: "bg-amber/20 text-navy" };
  if (n.kind === "payslip_published" || n.kind === "salary_window_open") return { Icon: Wallet, cls: "bg-navy/10 text-navy" };
  if (n.kind === "missed_punch_reminder") return { Icon: CalendarClock, cls: "bg-coral/15 text-[#a3202a]" };
  if (n.kind === "attendance_corrected") return { Icon: CalendarClock, cls: "bg-amber/20 text-navy" };
  if (n.kind.startsWith("expense_")) return { Icon: Receipt, cls: "bg-emerald/15 text-emerald" };
  if (n.kind.startsWith("badge_")) return { Icon: Award, cls: "bg-lilac/30 text-navy" };
  return { Icon: Bell, cls: "bg-lavender text-navy" };
}

export function NotificationsList({ rows, viewerId }: { rows: NotificationRow[]; viewerId: string }) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const visible = filter === "all" ? rows : rows.filter((r) => categoryOf(r) === filter);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const count = f.key === "all" ? rows.length : rows.filter((r) => categoryOf(r) === f.key).length;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                filter === f.key
                  ? "bg-navy text-white shadow-sm"
                  : "bg-white text-navy/80 ring-1 ring-lavender hover:bg-lavender/50"
              }`}
            >
              {f.label}
              {count > 0 ? ` · ${count}` : ""}
            </button>
          );
        })}
      </div>

      <Card>
        {visible.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={filter === "all" ? "No notifications yet" : "Nothing in this category"}
            subtitle="Birthdays, cross-questions on leave requests, payslips, missed punches, expenses, and approvals appear here."
          />
        ) : (
          <ul className="divide-y divide-lavender/75">
            {visible.map((n) => {
              const { Icon, cls } = iconFor(n);
              const isQuestion = n.kind === "request_question";
              return (
                <li key={n.id}>
                  <Link
                    href={linkFor(n)}
                    className="group -mx-2 flex items-center gap-3.5 rounded-2xl px-2 py-3.5 transition-colors hover:bg-arctic"
                  >
                    <span className={`relative flex size-10 shrink-0 items-center justify-center rounded-xl ${cls}`}>
                      <Icon className="size-4.5" strokeWidth={2} />
                      {!n.read_at && (
                        <span
                          className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-navy ring-2 ring-white"
                          aria-label="Unread"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.read_at ? "text-graphite/85" : "font-semibold text-navy"}`}>
                        {notificationText({ ...n, viewer_id: viewerId })}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-graphite/55">
                        <span>
                          {formatDate(n.created_at, { day: "numeric", month: "short" })}, {formatTime(n.created_at)}
                        </span>
                        {isQuestion && <Chip tone="warning">Reply needed</Chip>}
                        {n.kind === "birthday_today" && <Chip tone="badge">Birthday</Chip>}
                        {(n.kind === "payslip_published" || n.kind === "salary_window_open") && <Chip tone="success">Payroll</Chip>}
                        {n.kind === "missed_punch_reminder" && <Chip tone="danger">Regularise</Chip>}
                        {n.kind === "attendance_corrected" && <Chip tone="warning">Attendance</Chip>}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-navy/35 transition-transform group-hover:translate-x-0.5 group-hover:text-navy" strokeWidth={2} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
