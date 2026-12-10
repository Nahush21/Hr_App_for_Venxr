import { Search } from "lucide-react";
import { PeopleList } from "@/components/profile/profile-view";
import { Card, PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("employees").select("id,full_name,photo_url,designation").eq("active", true).order("full_name");
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) query = query.or(`full_name.ilike.%${term}%,designation.ilike.%${term}%,department.ilike.%${term}%`);
  const { data: people } = await query;

  return (
    <>
      <PageHeader title="People" subtitle="Everyone at Venxr. The org chart comes in step 5." />
      <form className="mb-4 flex items-center gap-2 rounded-full bg-white px-4 ring-1 ring-lavender focus-within:ring-navy">
        <Search className="size-5 text-navy" strokeWidth={2} />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search name, role or team"
          aria-label="Search people"
          className="h-12 flex-1 bg-transparent text-sm outline-none"
        />
      </form>
      <Card>
        {people && people.length > 0 ? (
          <PeopleList people={people} />
        ) : (
          <p className="py-6 text-center text-sm text-graphite/70">No one matches “{q}”.</p>
        )}
      </Card>
    </>
  );
}
