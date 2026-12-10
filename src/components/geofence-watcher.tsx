"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { autoCheckoutDue, outsideAllOffices } from "@/lib/geo";
import { createClient } from "@/lib/supabase/client";

type Office = { latitude: number; longitude: number; radius_m: number };

const key = (sessionId: string) => `venxr-outside-since:${sessionId}`;
const read = (sessionId: string): number | null => {
  try {
    const v = Number(localStorage.getItem(key(sessionId)));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
};
const write = (sessionId: string, value: number | null) => {
  try {
    if (value === null) localStorage.removeItem(key(sessionId));
    else localStorage.setItem(key(sessionId), String(value));
  } catch {
    // Storage blocked (private mode): the timer just restarts on the next page load.
  }
};

/**
 * While an office session is open and the app is visible, watches location. After
 * 30 minutes outside every office it checks the person out at the time they left.
 * Nothing runs in the background: a PWA can't, and the consent text says so.
 */
export function GeofenceWatcher({ sessionId, offices }: { sessionId: string; offices: Office[] }) {
  const router = useRouter();
  const last = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (!("geolocation" in navigator) || !window.isSecureContext) return;
    let watchId: number | null = null;

    async function maybeCheckOut() {
      const since = read(sessionId);
      if (busy.current || !last.current || !autoCheckoutDue(since, Date.now())) return;
      busy.current = true;
      const { data } = await createClient().rpc("auto_check_out", {
        p_lat: last.current.lat,
        p_lng: last.current.lng,
        p_accuracy: last.current.accuracy,
        p_outside_since: new Date(since!).toISOString(),
      });
      busy.current = false;
      const code = (data as { code?: string } | null)?.code;
      if (code === "auto_closed" || code === "not_in" || code === "inside") write(sessionId, null);
      if (code === "auto_closed" || code === "not_in") router.refresh();
    }

    function onPosition(p: GeolocationPosition) {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
      const outside = outsideAllOffices(pos, offices);
      if (outside === null) return; // too imprecise to decide either way
      last.current = pos;
      if (!outside) write(sessionId, null);
      else if (read(sessionId) === null) write(sessionId, p.timestamp || Date.now());
      void maybeCheckOut();
    }

    function start() {
      if (watchId === null && document.visibilityState === "visible") {
        watchId = navigator.geolocation.watchPosition(onPosition, () => {}, { enableHighAccuracy: true, maximumAge: 60000, timeout: 30000 });
      }
    }
    function stop() {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
    const onVisibility = () => (document.visibilityState === "visible" ? start() : stop());

    start();
    const tick = setInterval(() => void maybeCheckOut(), 60000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [sessionId, offices, router]);

  return null;
}
