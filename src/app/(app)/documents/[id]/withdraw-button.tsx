"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

/** HR hides a policy from everyone else (or brings it back). Versions and files are kept. */
export function WithdrawButton({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (active && !window.confirm("Withdraw this policy? Employees will no longer see it. You can bring it back later.")) return;
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc("set_policy_active", { p_policy: id, p_active: !active });
    setBusy(false);
    if (err) {
      setError(err.code === "23505" ? "Another live policy already has this title." : err.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant={active ? "danger" : "secondary"} onClick={toggle} disabled={busy}>
        {busy ? "Saving…" : active ? "Withdraw policy" : "Publish again"}
      </Button>
      {error && <p className="text-sm text-[#a3202a]">{error}</p>}
    </div>
  );
}
