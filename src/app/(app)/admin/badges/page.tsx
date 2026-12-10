import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BadgeMark } from "@/components/badge-chip";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import type { BadgeIcon } from "@/lib/badges";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { setBadgeActive } from "./actions";
import { BadgeForm } from "./badge-form";

type Row = { id: string; name: string; description: string; icon: BadgeIcon; active: boolean };

export default async function AdminBadgesPage() {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) redirect("/");
  const supabase = await createClient();
  const [{ data: badges }, { data: counts }] = await Promise.all([
    supabase.from("badges").select("id,name,description,icon,active").order("active", { ascending: false }).order("name").returns<Row[]>(),
    supabase.from("badge_awards").select("badge_id"),
  ]);
  const given = new Map<string, number>();
  for (const a of counts ?? []) given.set(a.badge_id, (given.get(a.badge_id) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin" className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> Admin
      </Link>
      <PageHeader title="Create Badges" subtitle="Create the badges managers and HR can give, and what each one is for" />

      <Card>
        <h2 className="mb-3 font-bold">Add a badge</h2>
        <BadgeForm />
      </Card>

      {(badges ?? []).map((b) => (
        <Card key={b.id}>
          <div className="mb-3 flex items-center gap-3">
            <BadgeMark icon={b.icon} />
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">{b.name}</h2>
              <p className="text-xs text-graphite/70">
                {b.description} · given {given.get(b.id) ?? 0} time{(given.get(b.id) ?? 0) === 1 ? "" : "s"}
              </p>
            </div>
            {!b.active && <Chip>Retired</Chip>}
          </div>
          <BadgeForm badge={b} />
          <form action={setBadgeActive} className="mt-2">
            <input type="hidden" name="id" value={b.id} />
            <input type="hidden" name="active" value={String(!b.active)} />
            <Button variant="secondary" className="w-full">
              {b.active ? "Retire this badge" : "Bring it back"}
            </Button>
          </form>
        </Card>
      ))}
    </div>
  );
}
