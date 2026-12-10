import "server-only";
import type { PolicyCategory } from "./policies";
import { createClient } from "./supabase/server";

export type PolicyVersion = {
  id: string;
  version: number;
  file_path: string;
  file_size: number | null;
  effective_date: string;
  notes: string | null;
  uploaded_at: string;
  uploader: { full_name: string } | null;
};

export type Policy = {
  id: string;
  title: string;
  category: PolicyCategory;
  summary: string | null;
  active: boolean;
  updated_at: string;
  /** Newest first; the first one is current. */
  versions: PolicyVersion[];
};

const COLUMNS =
  "id,title,category,summary,active,updated_at,versions:policy_versions(id,version,file_path,file_size,effective_date,notes,uploaded_at,uploader:employees!policy_versions_uploaded_by_fkey(full_name))";

function sortVersions(p: Policy): Policy {
  return { ...p, versions: [...(p.versions ?? [])].sort((a, b) => b.version - a.version) };
}

/** Every policy the viewer may read (HR also sees withdrawn ones), A–Z. */
export async function listPolicies(): Promise<Policy[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("policies").select(COLUMNS).order("title").returns<Policy[]>();
  return (data ?? []).map(sortVersions);
}

export async function getPolicy(id: string): Promise<Policy | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("policies").select(COLUMNS).eq("id", id).maybeSingle<Policy>();
  return data ? sortVersions(data) : null;
}

/** Short-lived links to read the PDFs in the app (the bucket is private). */
export async function signPolicyFiles(paths: string[]): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.storage.from("policies").createSignedUrls(paths, 60 * 30);
  return new Map((data ?? []).flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl] as const] : [])));
}
