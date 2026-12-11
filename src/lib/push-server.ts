import "server-only";
import webpush from "web-push";
import { createAdminClient } from "./supabase/admin";

// Web Push delivery (decision-log #30). Keys come from `npx web-push generate-vapid-keys`,
// set as environment variables or, without Vercel access, in the database (decision-log #32).
type Keys = { publicKey: string; privateKey: string; subject: string };

export async function vapidKeys(): Promise<Keys | null> {
  const env = { publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "", privateKey: process.env.VAPID_PRIVATE_KEY ?? "" };
  if (env.publicKey && env.privateKey) return { ...env, subject: process.env.VAPID_SUBJECT || "mailto:hr@venxr.com" };
  const { data } = await createAdminClient()
    .from("push_settings")
    .select("vapid_public_key,vapid_private_key,vapid_subject")
    .maybeSingle<{ vapid_public_key: string | null; vapid_private_key: string | null; vapid_subject: string | null }>();
  if (!data?.vapid_public_key || !data.vapid_private_key) return null;
  return { publicKey: data.vapid_public_key, privateKey: data.vapid_private_key, subject: data.vapid_subject || "mailto:hr@venxr.com" };
}

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; url: string; tag: string };

/** Sends one pop-up to each device; returns the endpoints the browser says are gone (to forget). */
export async function sendPush(keys: Keys, targets: PushTarget[], message: PushMessage): Promise<string[]> {
  webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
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
