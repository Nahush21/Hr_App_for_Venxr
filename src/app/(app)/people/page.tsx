import Link from "next/link";
import { Search, Users } from "lucide-react";
import { PresenceLegend } from "@/components/presence";
import { PeopleList } from "@/components/profile/profile-view";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { getPresence } from "@/lib/presence-server";
import { createClient } from "@/lib/supabase/server";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("employees").select("id,full_name,photo_url,designation").eq("active", true).order("full_name");
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) query = query.or(`full_name.ilike.%${term}%,designation.ilike.%${term}%,department.ilike.%${term}%`);
  const [{ data: people }, presence] = await Promise.all([query, getPresence()]);

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader eyebrow="Directory" title="People" subtitle="Everyone at Venxr. Tap any teammate to view their profile." />

      <form className="flex items-center gap-2.5 rounded-full bg-white px-4 shadow-venxr ring-1 ring-lavender transition-all focus-within:ring-navy">
        <Search className="size-4 shrink-0 text-navy/60" strokeWidth={2} />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search name, role, or department…"
          aria-label="Search people"
          className="h-12 flex-1 bg-transparent text-sm text-graphite outline-none placeholder:text-graphite/45"
        />
        {q && (
          <Link href="/people" className="text-xs font-semibold text-navy/60 hover:text-navy">
            Clear
          </Link>
        )}
      </form>

      <Card>
        {people && people.length > 0 ? (
          <>
            <PeopleList people={people} grid presence={presence} />
            <PresenceLegend className="mt-3 px-1" />
          </>
        ) : (
          <EmptyState icon={Users} title={q ? `No one matches “${q}”` : "No employees yet"} subtitle="Try another name, role, or department." />
        )}
      </Card>
    </div>
  );
}
