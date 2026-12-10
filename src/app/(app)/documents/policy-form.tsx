"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, FileUp, X } from "lucide-react";
import { Button } from "@/components/ui";
import { formatFileSize, POLICY_CATEGORIES, POLICY_CATEGORY_LABEL, policyProblem, type PolicyCategory } from "@/lib/policies";
import { todayIst } from "@/lib/requests";
import { createClient } from "@/lib/supabase/client";

const FIELD =
  "h-12 w-full rounded-2xl border border-lavender bg-arctic/60 px-4 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-2 text-sm font-bold text-navy";

/** HR publishes a new policy, or (with `policy`) a new version that becomes current. */
export function PolicyForm({ policy }: { policy?: { id: string; title: string } }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const isNew = !policy;
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PolicyCategory | "">("");
  const [summary, setSummary] = useState("");
  const [effective, setEffective] = useState(todayIst());
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const problem = policyProblem({ isNew, title, category, effectiveDate: effective, file });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problem || busy || !file) return;
    setError(null);
    try {
      const supabase = createClient();
      setBusy("Uploading PDF…");
      const path = `${crypto.randomUUID()}.pdf`;
      const { error: upErr } = await supabase.storage.from("policies").upload(path, file, { contentType: "application/pdf", upsert: false });
      if (upErr) throw new Error(`Couldn't upload the PDF: ${upErr.message}`);
      setBusy("Publishing…");
      const { data, error: rpcErr } = await supabase.rpc("publish_policy", {
        p_policy: policy?.id ?? null,
        p_title: isNew ? title.trim() : null,
        p_category: isNew ? category : null,
        p_summary: isNew ? summary.trim() : null,
        p_effective: effective,
        p_path: path,
        p_notes: notes.trim() || null,
      });
      if (rpcErr) {
        await supabase.storage.from("policies").remove([path]);
        throw new Error(rpcErr.code === "23505" ? "A policy with this title already exists. Open it and upload a new version instead." : rpcErr.message);
      }
      router.push(`/documents/${data as string}?published=1`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {isNew && (
        <>
          <label className={LABEL}>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Leave policy" className={FIELD} />
          </label>
          <label className={LABEL}>
            Category
            <span className="relative">
              <select value={category} onChange={(e) => setCategory(e.target.value as PolicyCategory)} className={`${FIELD} appearance-none pr-10`}>
                <option value="" disabled>
                  Choose a category
                </option>
                {POLICY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {POLICY_CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-navy/70" strokeWidth={2} />
            </span>
          </label>
          <label className={LABEL}>
            <span>
              Summary <span className="font-medium text-graphite/50">(optional)</span>
            </span>
            <input value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={300} placeholder="Leave types, yearly quotas and how to apply" className={FIELD} />
          </label>
        </>
      )}

      <label className={LABEL}>
        Takes effect on
        <input type="date" required value={effective} onChange={(e) => setEffective(e.target.value)} className={FIELD.replace("px-4", "px-3")} />
      </label>

      {!isNew && (
        <label className={LABEL}>
          <span>
            What changed <span className="font-medium text-graphite/50">(optional)</span>
          </span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} placeholder="Sick leave raised to 10 days" className={FIELD} />
        </label>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold text-navy">PDF file</span>
        <input ref={fileInput} type="file" accept="application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        {file ? (
          <div className="flex items-center gap-3 rounded-2xl bg-arctic/70 px-4 py-3 ring-1 ring-lavender">
            <FileUp className="size-4 shrink-0 text-navy" strokeWidth={2} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-navy">{file.name}</span>
              <span className="block text-xs text-graphite/60">{formatFileSize(file.size)}</span>
            </span>
            <button
              type="button"
              aria-label="Remove file"
              onClick={() => {
                setFile(null);
                if (fileInput.current) fileInput.current.value = "";
              }}
              className="flex size-8 items-center justify-center rounded-full text-navy/70 hover:bg-lavender/60"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-periwinkle bg-arctic/40 text-sm font-semibold text-navy transition-colors hover:bg-arctic"
          >
            <FileUp className="size-4" strokeWidth={2} /> Choose PDF (up to 10 MB)
          </button>
        )}
      </div>

      {error && <p className="rounded-2xl bg-coral/10 px-4 py-3 text-sm text-[#a3202a]">{error}</p>}
      {!error && problem && (title || category || file) && <p className="text-xs text-graphite/60">{problem}</p>}

      <Button type="submit" disabled={Boolean(problem) || Boolean(busy)}>
        {busy ?? (isNew ? "Publish policy" : "Publish new version")}
      </Button>
    </form>
  );
}
