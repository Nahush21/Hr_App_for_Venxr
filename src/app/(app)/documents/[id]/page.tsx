import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink, FileText, History } from "lucide-react";
import { Card, Chip, SectionLabel } from "@/components/ui";
import { formatDate, istDate } from "@/lib/format";
import { formatFileSize, POLICY_CATEGORY_LABEL } from "@/lib/policies";
import { getPolicy, signPolicyFiles } from "@/lib/policies-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { PolicyForm } from "../policy-form";
import { WithdrawButton } from "./withdraw-button";

const day = (d: string) => formatDate(`${d}T00:00:00+05:30`);

export default async function PolicyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ published?: string }>;
}) {
  const [{ id }, { published }, me] = await Promise.all([params, searchParams, requireEmployee()]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const policy = await getPolicy(id);
  if (!policy || policy.versions.length === 0) notFound();

  const hr = can(me.role, "publishPolicies");
  const [current, ...previous] = policy.versions;
  const urls = await signPolicyFiles(policy.versions.map((v) => v.file_path));
  const currentUrl = urls.get(current.file_path);
  const upcoming = current.effective_date > istDate();
  // iPhone and iPad browsers show only the first page of an embedded PDF, so they get a big
  // "Open full PDF" button instead of the preview (checklist M6-2).
  const ios = /iPhone|iPad|iPod/.test((await headers()).get("user-agent") ?? "");

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      <Link href="/documents" className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> Documents
      </Link>

      {published && (
        <p role="status" className="rounded-2xl bg-emerald/12 px-4 py-3 text-sm font-medium text-[#02664b]">
          Published. Everyone can read version {current.version} now.
        </p>
      )}

      <Card>
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lavender/75 text-navy">
            <FileText className="size-5" strokeWidth={1.9} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="font-heading text-xl font-bold tracking-tight text-navy">{policy.title}</h1>
              {!policy.active && <Chip tone="neutral">Withdrawn</Chip>}
            </div>
            <p className="mt-0.5 text-sm text-graphite/65">
              {POLICY_CATEGORY_LABEL[policy.category]} · Version {current.version} · {upcoming ? "takes effect" : "effective"} {day(current.effective_date)}
            </p>
            {policy.summary && <p className="mt-2 text-sm text-graphite/80">{policy.summary}</p>}
            {current.notes && <p className="mt-2 text-xs text-graphite/60">What changed: {current.notes}</p>}
          </div>
        </div>
        {currentUrl && (
          <a
            href={currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={
              ios
                ? "mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-white hover:bg-navy/90"
                : "mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-navy ring-1 ring-periwinkle hover:bg-arctic"
            }
          >
            <ExternalLink className="size-4" strokeWidth={2} /> Open full PDF
          </a>
        )}
      </Card>

      {currentUrl && ios ? (
        <p className="px-1 text-xs text-graphite/65">The PDF opens in a new tab with every page. Come back with the back arrow or by closing the tab.</p>
      ) : currentUrl ? (
        <div className="overflow-hidden rounded-[1.75rem] bg-white shadow-venxr ring-1 ring-lavender">
          <iframe src={currentUrl} title={`${policy.title}, version ${current.version}`} className="h-[75vh] w-full" />
        </div>
      ) : (
        <Card>
          <p className="text-sm text-graphite/70">The PDF couldn&apos;t be loaded. Refresh the page to try again.</p>
        </Card>
      )}

      {previous.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionLabel>Previous versions</SectionLabel>
          <Card className="p-2 sm:p-3">
            <ul className="divide-y divide-lavender/70">
              {previous.map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-2.5 py-3">
                  <History className="size-4 shrink-0 text-navy/60" strokeWidth={2} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-navy">
                      Version {v.version} · effective {day(v.effective_date)}
                    </span>
                    <span className="block truncate text-xs text-graphite/60">
                      {formatFileSize(v.file_size)} · uploaded {formatDate(v.uploaded_at)}
                      {v.uploader ? ` by ${v.uploader.full_name}` : ""}
                      {v.notes ? ` · ${v.notes}` : ""}
                    </span>
                  </span>
                  {urls.get(v.file_path) && (
                    <a href={urls.get(v.file_path)} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-bold text-navy underline">
                      Open
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      {hr && (
        <section className="flex flex-col gap-2">
          <SectionLabel>Upload a new version</SectionLabel>
          <Card>
            <p className="mb-4 text-sm text-graphite/65">
              The new PDF becomes the current version. Version {current.version} moves to Previous versions and stays readable.
            </p>
            <PolicyForm policy={{ id: policy.id, title: policy.title }} />
          </Card>
          <WithdrawButton id={policy.id} active={policy.active} />
        </section>
      )}
    </div>
  );
}
