"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

// Pop-up notifications (Web Push, decision-log #30). The device is registered to whoever is
// signed in; signing out forgets it (the endpoint cookie lets /auth/signout do that).
const COOKIE = "vp_push";

function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function save(sub: PushSubscription) {
  const json = sub.toJSON();
  const { error } = await createClient().rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
    p_agent: navigator.userAgent,
  });
  if (error) throw new Error(error.message);
  document.cookie = `${COOKIE}=${encodeURIComponent(sub.endpoint)}; path=/; max-age=31536000; samesite=lax`;
}

/** Mounted on every signed-in page: registers the worker, keeps this device linked to the person signed in, and follows taps on pop-ups. */
export function ServiceWorkerBridge() {
  useEffect(() => {
    if (!supported()) return;
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "open" && typeof e.data.url === "string") window.location.assign(e.data.url);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    navigator.serviceWorker
      .register("/sw.js")
      .then(async (reg) => {
        if (Notification.permission !== "granted") return;
        const sub = await reg.pushManager.getSubscription();
        if (sub) await save(sub);
      })
      .catch(() => {});
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);
  return null;
}

type State = "loading" | "unsupported" | "denied" | "off" | "on";

/** Notifications page: turn pop-ups on or off for this device. */
export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supported()) return setState("unsupported");
    if (Notification.permission === "denied") return setState("denied");
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub && Notification.permission === "granted" ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);

  async function turnOn() {
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      await save(sub);
      setState("on");
      await reg.showNotification("Venxr People", { body: "Pop-ups are on. Tap one to open it in the app.", icon: "/icons/icon-192.png", data: { url: "/notifications" } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't turn pop-ups on. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await createClient().rpc("remove_push_subscription", { p_endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      document.cookie = `${COOKIE}=; path=/; max-age=0`;
      setState("off");
    } catch {
      setError("Couldn't turn pop-ups off. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;
  const text =
    !publicKey
      ? "Pop-ups aren't set up on the server yet."
      : state === "unsupported"
        ? "This browser can't show pop-ups. On an iPhone, add Venxr People to your Home Screen (Share → Add to Home Screen), open it from there and turn pop-ups on."
        : state === "denied"
          ? "Pop-ups are blocked for this site. Allow notifications for it in your browser or phone settings, then come back."
          : state === "on"
            ? "On for this device. Only your own notifications pop up, and tapping one opens it in the app."
            : "Get a pop-up on this device when something needs you. Tap it to open the details in the app.";

  return (
    <Card className="flex flex-wrap items-center gap-3 py-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lavender/75 text-navy">
        <BellRing className="size-5" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-navy">Pop-up notifications</p>
        <p className="text-xs text-graphite/65">{text}</p>
        {error && <p className="mt-1 text-xs font-semibold text-[#a3202a]">{error}</p>}
      </div>
      {publicKey && state === "off" && (
        <Button onClick={turnOn} disabled={busy}>
          {busy ? "Turning on…" : "Turn on"}
        </Button>
      )}
      {state === "on" && (
        <Button variant="secondary" onClick={turnOff} disabled={busy}>
          {busy ? "Turning off…" : "Turn off"}
        </Button>
      )}
    </Card>
  );
}
