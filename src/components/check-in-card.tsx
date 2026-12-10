"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogOut, MapPin } from "lucide-react";
import { checkResultMessage, formatHm, workedMinutes, type CheckResult, type Session } from "@/lib/attendance";
import { geoErrorMessage } from "@/lib/geo";
import { GeoError, getPosition, isIos } from "@/lib/geolocation";
import { createClient } from "@/lib/supabase/client";
import { LocationConsentSheet } from "./location-consent";
import { Button, Card, Chip } from "./ui";

type Feedback = { tone: "success" | "danger"; text: string } | null;

/** The server answered but refused (as opposed to no connection at all). */
class ServerError extends Error {}

export function CheckInCard({
  sessions,
  consentAt,
  hiddenNote,
  wfhToday = false,
}: {
  sessions: Session[];
  consentAt: string | null;
  hiddenNote?: boolean;
  /** Approved WFH today: check-in works from anywhere. */
  wfhToday?: boolean;
}) {
  const router = useRouter();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState<"in" | "out" | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [askConsent, setAskConsent] = useState(false);
  const [consent, setConsent] = useState(consentAt);

  const open = sessions.find((s) => s.status === "open");
  const total = workedMinutes(sessions, now);

  // Live counter: refresh every 20 s while checked in.
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, [open]);

  async function run(kind: "in" | "out", consentGiven = Boolean(consent)) {
    setFeedback(null);
    if (kind === "in" && !consentGiven) return setAskConsent(true);
    setBusy(kind);
    try {
      const p = await getPosition();
      const { data, error } = await createClient().rpc(kind === "in" ? "check_in" : "check_out", {
        p_lat: p.lat,
        p_lng: p.lng,
        p_accuracy: p.accuracy,
      });
      if (error) throw new ServerError(error.code === "PGRST202" ? "Check-in isn't set up on the server yet. Tell your admin (database update pending)." : error.message);
      const result = data as CheckResult;
      setFeedback({ tone: result.ok ? "success" : "danger", text: checkResultMessage(result) });
      if (result.ok) {
        setNow(new Date());
        router.refresh();
      }
    } catch (err) {
      setFeedback({
        tone: "danger",
        text:
          err instanceof GeoError
            ? geoErrorMessage(err.kind, isIos())
            : err instanceof ServerError
              ? err.message
              : "Couldn't reach the server. Check your connection and try again.",
      });
    } finally {
      setBusy(null);
    }
  }

  const status = open
    ? { label: open.mode === "wfh" ? "Working from home" : "Checked in", tone: "success" as const }
    : sessions.some((s) => s.status === "closed")
      ? { label: "Checked out", tone: "neutral" as const }
      : { label: "Not checked in", tone: "neutral" as const };

  return (
    <Card className="bg-navy text-white ring-0">
      <div className="flex items-center justify-between">
        <span className="text-sm text-sky">Today</span>
        <Chip tone={status.tone}>{status.label}</Chip>
      </div>
      <p className="mt-3 font-heading text-5xl font-bold tabular-nums" aria-live="polite">
        {formatHm(total)}
      </p>
      <p className="text-sm text-white/80">
        hours worked
        {open && (
          <>
            {" · since "}
            {new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(open.check_in_at))}
            {open.office_name ? ` at ${open.office_name}` : ""}
          </>
        )}
      </p>

      {open ? (
        <Button onClick={() => run("out")} disabled={busy !== null} variant="onDark" className="mt-4 w-full">
          <LogOut className="size-5" strokeWidth={2} /> {busy === "out" ? "Checking out…" : "Check out"}
        </Button>
      ) : (
        <Button onClick={() => run("in")} disabled={busy !== null} variant="accent" className="mt-4 w-full">
          {busy === "in" ? <MapPin className="size-5 animate-pulse" strokeWidth={2} /> : <Clock className="size-5" strokeWidth={2} />}
          {busy === "in" ? "Finding your location…" : "Check in"}
        </Button>
      )}

      {feedback && (
        <p
          role={feedback.tone === "danger" ? "alert" : "status"}
          className={`mt-3 rounded-2xl px-4 py-3 text-sm ${feedback.tone === "success" ? "bg-emerald/20 text-white" : "bg-coral/25 text-white"}`}
        >
          {feedback.text}
        </p>
      )}
      {wfhToday && !open && <p className="mt-3 text-center text-sm text-sky">Approved WFH today: you can check in from anywhere.</p>}
      <p className="mt-3 text-center text-xs text-white/60">
        {open?.mode === "office"
          ? "Leave the office for 30 minutes with the app open and you're checked out automatically."
          : "Location is read when you tap, and never while the app is closed."}
      </p>
      {hiddenNote && <p className="mt-1 text-center text-xs text-sky">Hidden from staff until switched on in Admin</p>}

      {askConsent && (
        <LocationConsentSheet
          onClose={() => setAskConsent(false)}
          onAllowed={(at) => {
            setConsent(at);
            setAskConsent(false);
            void run("in", true);
          }}
        />
      )}
    </Card>
  );
}
