import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import { BadgeMark } from "@/components/badge-chip";
import { PresenceDot, PresenceLegend } from "@/components/presence";
import { Avatar, Button, Card, Chip, PageHeader } from "@/components/ui";
import { awardLine, leaderboardMonth, rankWall, shiftMonth, timeAgo, type BadgeIcon, type FeedAward, type WallRow } from "@/lib/badges";
import { monthTitle } from "@/lib/calendar";
import { istDate } from "@/lib/format";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { BADGE_MENU_LABEL, badgeAction, can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { getPresence } from "@/lib/presence-server";
import { createClient } from "@/lib/supabase/server";
import { declineNomination } from "./actions";
import { GiveBadgeForm, type BadgeOption, type PersonOption } from "./give-badge-form";

type Nomination = { id: string; citation: string; created_at: string; badges: { id: string; name: string; icon: BadgeIcon } | null; recipient: { id: string; full_name: string } | null; nominator: { full_name: string } | null };

export default async function BadgesPage({ searchParams }: { searchParams: Promise<{ give?: string; given?: string; month?: string }> }) {
  const [me, flags, { give, given, month: monthParam }] = await Promise.all([requireEmployee(), getFeatureFlags(), searchParams]);
  if (!isVisible(flags, "badges", me.role)) redirect("/");
  const canAward = can(me.role, "awardBadges");
  const thisMonth = istDate().slice(0, 7);
  const month = leaderboardMonth(monthParam, thisMonth);

  const supabase = await createClient();
  const [{ data: feed }, { data: badges }, { data: people }, { data: wall }, { data: nominations }, presence] = await Promise.all([
    supabase.rpc("badge_feed", { p_limit: 30 }),
    supabase.from("badges").select("id,name,icon,description").eq("active", true).order("name"),
    supabase.from("employees").select("id,full_name,designation").eq("active", true).neq("role", "super_admin").neq("id", me.id).order("full_name"),
    supabase.rpc("badge_wall", { p_month: `${month}-01` }),
    canAward
      ? supabase
          .from("badge_nominations")
          .select("id,citation,created_at,badges(id,name,icon),recipient:employees!badge_nominations_recipient_id_fkey(id,full_name),nominator:employees!badge_nominations_nominated_by_fkey(full_name)")
          .eq("status", "pending")
          .order("created_at")
          .returns<Nomination[]>()
      : Promise.resolve({ data: [] as Nomination[] }),
    getPresence(),
  ]);
  const awards = (feed ?? []) as FeedAward[];
  // "Give this badge" on a nomination pre-fills the form with its badge, person and words.
  const chosen = (nominations ?? []).find((n) => n.id === give);
  const preset =
    chosen && chosen.badges && chosen.recipient
      ? { badgeId: chosen.badges.id, recipientId: chosen.recipient.id, citation: chosen.citation, nominationId: chosen.id }
      : undefined;
  const board = rankWall((wall ?? []) as WallRow[]).slice(0, 10);
  const [year, mm] = month.split("-").map(Number) as [number, number];
  const monthHref = (m: string) => (m === thisMonth ? "/badges" : `/badges?month=${m}`);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={BADGE_MENU_LABEL[badgeAction(me.role)]}
        subtitle={canAward ? "Recognise someone who did something well" : "Nominate a colleague who did something well"}
      />
      {given && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">Badge given. Everyone can see it in the feed.</p>}

      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold">
            <Trophy className="size-5 text-navy" strokeWidth={2} /> Leaderboard
          </h2>
          <nav aria-label="Leaderboard month" className="flex items-center gap-1 text-sm">
            <Link href={monthHref(shiftMonth(month, -1))} aria-label="Previous month" className="flex size-8 items-center justify-center rounded-full text-navy hover:bg-arctic">
              <ChevronLeft className="size-4" strokeWidth={2} />
            </Link>
            <span className="min-w-28 text-center font-semibold text-navy">{monthTitle(year, mm)}</span>
            {month < thisMonth ? (
              <Link href={monthHref(shiftMonth(month, 1))} aria-label="Next month" className="flex size-8 items-center justify-center rounded-full text-navy hover:bg-arctic">
                <ChevronRight className="size-4" strokeWidth={2} />
              </Link>
            ) : (
              <span className="size-8" aria-hidden />
            )}
          </nav>
        </div>
        {board.length === 0 ? (
          <p className="py-3 text-center text-sm text-graphite/70">No badges given in {monthTitle(year, mm)}{month === thisMonth ? " yet" : ""}.</p>
        ) : (
          <ol className="flex flex-col divide-y divide-lavender/70">
            {board.map((w) => (
              <li key={w.recipient_id}>
                <Link href={`/people/${w.recipient_id}`} className="flex items-center gap-3 py-2 hover:bg-arctic/60">
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      w.place === 1 ? "bg-amber/30 text-navy" : w.place <= 3 ? "bg-lavender text-navy" : "text-graphite/60"
                    }`}
                  >
                    {w.place}
                  </span>
                  <Avatar name={w.recipient_name} src={w.recipient_photo} size={32} presence={presence[w.recipient_id]} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-graphite">{w.recipient_name}</span>
                  <span className="shrink-0 text-sm font-bold text-navy">
                    {w.awards} {w.awards === 1 ? "badge" : "badges"}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {(nominations ?? []).length > 0 && (
        <Card>
          <h2 className="mb-2 font-bold">Nominations from colleagues</h2>
          <ul className="flex flex-col gap-4">
            {(nominations ?? []).map((n) => (
              <li key={n.id} className="rounded-2xl bg-arctic p-3">
                <div className="flex items-center gap-2">
                  {n.badges && <BadgeMark icon={n.badges.icon} size={32} />}
                  <p className="min-w-0 flex-1 text-sm">
                    <span className="font-medium text-graphite">{n.nominator?.full_name.split(" ")[0] ?? "Someone"}</span> nominated{" "}
                    <span className="font-medium text-graphite">{n.recipient?.full_name ?? "someone"}</span> for{" "}
                    <span className="font-bold text-navy">{n.badges?.name}</span>
                  </p>
                </div>
                <p className="mt-2 text-sm text-graphite/80">“{n.citation}”</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link
                    href={`/badges?give=${n.id}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-navy px-4 text-sm font-bold text-white"
                  >
                    Give this badge
                  </Link>
                  <form action={declineNomination}>
                    <input type="hidden" name="id" value={n.id} />
                    <Button variant="secondary" className="w-full">
                      Decline
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-bold">
          {preset ? `Give ${chosen?.recipient?.full_name.split(" ")[0]} this badge` : canAward ? "Give a badge" : "Nominate a colleague"}
        </h2>
        <GiveBadgeForm
          key={preset?.nominationId ?? "new"}
          badges={(badges ?? []) as BadgeOption[]}
          people={(people ?? []) as PersonOption[]}
          canAward={canAward}
          preset={preset}
        />
        {!canAward && <p className="mt-2 text-xs text-graphite/60">Their manager or HR turns nominations into badges.</p>}
      </Card>

      <Card>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Recently</h2>
          <PresenceLegend />
        </div>
        {awards.length === 0 ? (
          <p className="py-6 text-center text-sm text-graphite/70">No badges yet. Be the first to recognise someone.</p>
        ) : (
          <ul className="flex flex-col gap-4 py-2">
            {awards.map((a) => (
              <li key={a.id} className="flex gap-3">
                <BadgeMark icon={a.icon} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-graphite">
                    <Link href={`/people/${a.recipient_id}`} className="inline-flex items-center gap-1.5 font-medium text-navy">
                      {presence[a.recipient_id] && <PresenceDot status={presence[a.recipient_id]} size={8} />}
                      {a.recipient_name}
                    </Link>{" "}
                    · <Chip tone="badge">{a.badge_name}</Chip>
                  </p>
                  <p className="mt-1 text-sm text-graphite/80">“{a.citation}”</p>
                  <p className="mt-1 text-xs text-graphite/60">
                    {awardLine(a)} · {timeAgo(a.created_at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
