import "server-only";
import webpush from "web-push";

// Web Push delivery (decision-log #30). Keys come from `npx web-push generate-vapid-keys`.
const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
const SUBJECT = process.env.VAPID_SUBJECT || "mailto:hr@venxr.com";

export const isPushConfigured = Boolean(PUBLIC_KEY && PRIVATE_KEY);

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; url: string; tag: string };

/** Sends one pop-up to each device; returns the endpoints the browser says are gone (to forget). */
export async function sendPush(targets: PushTarget[], message: PushMessage): Promise<string[]> {
  if (!isPushConfigured) return [];
  webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
  const gone: string[] = [];
  await Promise.all(
    targets.map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(message), {
          TTL: 60 * 60 * 24,
          urgency: "high",
        });
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(t.endpoint);
      }
    }),
  );
  return gone;
}
