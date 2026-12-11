"use client";

import { useActionState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui";
import { importEmployees, type FormState } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(importEmployees, { errors: [], message: null });
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-sm text-graphite/70">
        A CSV with at least each person&apos;s email and name. HR&apos;s own sheet works as it is (e.g. &quot;Email ID&quot;, &quot;Employee Name&quot;,
        &quot;Department&quot;, &quot;Reporting manager&quot; by name or email); from Excel, use File → Save As → CSV. Optional: <code>role</code>,{" "}
        <code>joining_date</code> (YYYY-MM-DD), <code>phone</code>. Existing people are updated by email. Nothing is imported if any row has a problem.
      </p>
      <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-navy/40 bg-arctic px-4 py-3 text-sm text-graphite">
        <Upload className="size-5 text-navy" strokeWidth={2} />
        <input type="file" name="file" accept=".csv,text/csv" required className="min-w-0 flex-1 text-sm" />
      </label>
      {state.errors.length > 0 && (
        <ul role="alert" className="max-h-60 overflow-y-auto rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {state.message && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">{state.message}</p>}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Importing…" : "Import sheet"}
      </Button>
    </form>
  );
}
