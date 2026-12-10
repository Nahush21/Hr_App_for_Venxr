"use client";

import { useActionState, useState } from "react";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui";
import { geoErrorMessage, parseCoordinatePair, RADIUS_MAX_M, RADIUS_MIN_M } from "@/lib/geo";
import { GeoError, getPosition, isIos } from "@/lib/geolocation";
import { saveOffice, type FormState } from "../actions";

type Office = { id: string; name: string; latitude: number; longitude: number; radius_m: number };

const INITIAL: FormState = { ok: false, message: null, errors: [] };
const INPUT = "h-12 rounded-2xl border border-periwinkle px-4 text-base text-graphite outline-none focus:border-navy";

export function OfficeForm({ office, onDone }: { office?: Office; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const next = await saveOffice(prev, form);
    if (next.ok && !office) {
      setLat("");
      setLng("");
      setGeoNote(null);
    }
    if (next.ok) onDone?.();
    return next;
  }, INITIAL);
  const [lat, setLat] = useState(office?.latitude.toString() ?? "");
  const [lng, setLng] = useState(office?.longitude.toString() ?? "");
  const [locating, setLocating] = useState(false);
  const [geoNote, setGeoNote] = useState<string | null>(null);

  // Pasting "18.5204, 73.8567" from Google Maps into either box fills both. Only on
  // paste: while typing, "18,5" (a comma decimal) would look like a pair.
  function onCoordinatePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pair = parseCoordinatePair(e.clipboardData.getData("text"));
    if (!pair) return;
    e.preventDefault();
    setLat(pair.lat.toString());
    setLng(pair.lng.toString());
    setGeoNote("Filled both from the pasted coordinates.");
  }

  async function useMyLocation() {
    setLocating(true);
    setGeoNote(null);
    try {
      const p = await getPosition();
      setLat(p.lat.toFixed(6));
      setLng(p.lng.toFixed(6));
      setGeoNote(`Location found (accurate to about ${Math.round(p.accuracy)} m). Stand in the middle of the office for the best result.`);
    } catch (err) {
      setGeoNote(err instanceof GeoError ? geoErrorMessage(err.kind, isIos()) : "Couldn't get your location.");
    } finally {
      setLocating(false);
    }
  }

  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      {office && <input type="hidden" name="id" value={office.id} />}
      <label className="flex flex-col gap-1 text-sm font-medium text-navy">
        Office name
        <input name="name" required defaultValue={office?.name} placeholder="Pune office" className={INPUT} />
      </label>

      <Button type="button" variant="secondary" onClick={useMyLocation} disabled={locating}>
        <LocateFixed className="size-5" strokeWidth={2} />
        {locating ? "Finding you…" : "Use my current location"}
      </Button>
      {geoNote && <p className="text-sm text-graphite/80">{geoNote}</p>}

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-navy">
          Latitude
          <input name="latitude" inputMode="decimal" required value={lat} onChange={(e) => setLat(e.target.value)} onPaste={onCoordinatePaste} className={INPUT} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-navy">
          Longitude
          <input name="longitude" inputMode="decimal" required value={lng} onChange={(e) => setLng(e.target.value)} onPaste={onCoordinatePaste} className={INPUT} />
        </label>
      </div>
      <p className="-mt-1 text-xs text-graphite/70">
        No GPS here? In Google Maps, long-press the office, copy the coordinates and paste them into Latitude.
      </p>
      {lat && lng && (
        <a
          href={`https://www.google.com/maps?q=${lat},${lng}`}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-navy underline"
        >
          Check this point on Google Maps
        </a>
      )}

      <label className="flex flex-col gap-1 text-sm font-medium text-navy">
        Radius in metres ({RADIUS_MIN_M}–{RADIUS_MAX_M})
        <input
          name="radius_m"
          type="text"
          inputMode="numeric"
          required
          defaultValue={office?.radius_m ?? 150}
          onFocus={(e) => e.target.select()}
          className={INPUT}
        />
      </label>

      {state.errors.length > 0 && (
        <ul role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {state.message && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">{state.message}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : office ? "Save changes" : "Add office"}
      </Button>
    </form>
  );
}
