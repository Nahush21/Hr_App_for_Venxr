"use client";

import { useEffect, useState } from "react";
import { formatHm, workedMinutes, type Session } from "@/lib/attendance";

/** Time worked in one session; keeps counting while the session is still open. */
export function SessionDuration({ session }: { session: Session }) {
  const [now, setNow] = useState(() => new Date());
  const open = session.status === "open";

  // Same 20 s refresh as the live counter on the check-in card.
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, [open]);

  return (
    <span className="font-medium tabular-nums" suppressHydrationWarning>
      {formatHm(workedMinutes([session], now))}
    </span>
  );
}
