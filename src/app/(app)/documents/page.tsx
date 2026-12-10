import Link from "next/link";
import { ChevronRight, FileText, Plus, Search } from "lucide-react";
import { Card, Chip, EmptyState, PageHeader } from "@/components/ui";
import { formatDate, istDate } from "@/lib/format";
import { isPolicyCategory, matchesPolicySearch, POLICY_CATEGORIES, POLICY_CATEGORY_LABEL } from "@/lib/policies";
import { listPolicies } from "@/lib/policies-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const [me, params, all] = await Promise.all([requireEmployee(), searchParams, listPolicies()]);
  const q = (params.q ?? "").slice(0, 100);
  const cat = isPolicyCategory(params.cat) ? params.cat : null;
  const hr = can(me.role, "publishPolicies");
  const today = istDate();

  const policies = all.filter((p) => (!cat || p.category === cat) && matchesPolicySearch(p, q));
  const usedCategories = POLICY_CATEGORIES.filter((c) => all.some((p) => p.category === c));
  const href = (next: { q?: string; cat?: string | null }) => {
    const sp = new URLSearchParams();
    const nq = next.q ?? q;
    const nc = next.cat === undefined ? cat : next.cat;
    if (nq) sp.set("q", nq);
    if (nc) sp.set("cat", nc);
    const s = sp.toString();
    return s ? `/documents?${s}` : "/documents";
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow="Library"
        title="Documents"
        subtitle="Company policies: leave, attendance, WFH, expenses, code of conduct and the HR handbook."
        action={
          hr ? (
            <Link
              href="/documents/new"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-white shadow-sm shadow-navy/15 hover:bg-navy/92"
            >
              <Plus className="size-4" strokeWidth={2.2} /> Publish policy
            </Link>
          ) : undefined
        }
      />

      <form className="flex items-center gap-2.5 rounded-full bg-white px-4 shadow-venxr ring-1 ring-lavender transition-all focus-within:ring-navy">
        <Search className="size-4 shrink-0 text-navy/60" strokeWidth={2} />
        {cat && <input type="hidden" name="cat" value={cat} />}
        <input
          name="q"
          defaultValue={q}
          placeholder="Search policies…"
          aria-label="Search policies"
          className="h-12 flex-1 bg-transparent text-sm text-graphite outline-none placeholder:text-graphite/45"
        />
        {q && (
          <Link href={href({ q: "" })} className="text-xs font-semibold text-navy/60 hover:text-navy">
            Clear
          </Link>
        )}
      </form>

      {usedCategories.length > 1 && (
        <nav aria-label="Categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <CategoryLink href={href({ cat: null })} active={!cat}>
            All
          </CategoryLink>
          {usedCategories.map((c) => (
            <CategoryLink key={c} href={href({ cat: c })} active={cat === c}>
              {POLICY_CATEGORY_LABEL[c]}
            </CategoryLink>
          ))}
        </nav>
      )}

      <Card className="p-2 sm:p-3">
        {policies.length > 0 ? (
          <ul className="divide-y divide-lavender/70">
            {policies.map((p) => {
              const current = p.versions[0];
              const upcoming = current && current.effective_date > today;
              return (
                <li key={p.id}>
                  <Link href={`/documents/${p.id}`} className="group flex items-center gap-3 rounded-2xl px-2.5 py-3 transition-colors hover:bg-arctic">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lavender/75 text-navy">
                      <FileText className="size-5" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-heading text-sm font-bold text-navy">{p.title}</span>
                        {!p.active && <Chip tone="neutral">Withdrawn</Chip>}
                        {upcoming && <Chip tone="badge">From {formatDate(`${current.effective_date}T00:00:00+05:30`)}</Chip>}
                      </span>
                      <span className="block truncate text-xs text-graphite/65">
                        {POLICY_CATEGORY_LABEL[p.category]}
                        {current && ` · v${current.version} · effective ${formatDate(`${current.effective_date}T00:00:00+05:30`)}`}
                      </span>
                      {p.summary && <span className="mt-0.5 block truncate text-xs text-graphite/55">{p.summary}</span>}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-navy/50 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={FileText}
            title={all.length === 0 ? "No policies published yet" : "No policies match"}
            subtitle={all.length === 0 ? (hr ? "Publish the first policy as a PDF." : "HR hasn't published any policies yet.") : "Try another word or category."}
          />
        )}
      </Card>
    </div>
  );
}

function CategoryLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
        active ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-lavender hover:ring-periwinkle"
      }`}
    >
      {children}
    </Link>
  );
}
