import * as webpush from "web-push";
import { DailyTrackingRecord, PushSubscriptionItem } from "@/types/tracker";
import { buildPendingReminderText } from "./reminderUtils";

export { buildPendingReminderText };

// Standard VAPID keys for Web Push. Override in production using env variables:
// VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
const DEFAULT_VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY || "BP3t5ZGFmKN4n4GyOAsKQ5rv2lBTUJ3_WxrXzIwDoJoaTYtoBacuRiS2k0uhunC5wW-CV6BV3XNseVH3GLOEnjQ";
const DEFAULT_VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || "Asd7Y3xt4e_Feyf9ovPyknXW2gWarB4FnD3qu4xS_Rw";
const DEFAULT_VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:admin@personalstudytracker.com";

let isVapidConfigured = false;
function configureVapid() {
  if (!isVapidConfigured) {
    webpush.setVapidDetails(
      DEFAULT_VAPID_SUBJECT,
      DEFAULT_VAPID_PUBLIC,
      DEFAULT_VAPID_PRIVATE
    );
    isVapidConfigured = true;
  }
}

export function getPublicVapidKey(): string {
  return DEFAULT_VAPID_PUBLIC;
}

export async function sendWebPushToSubscriptions(
  subscriptions: PushSubscriptionItem[],
  title: string,
  body: string,
  extraPayload?: {
    isAlarm?: boolean;
    alarmSlot?: string;
    alarmKind?: string;
    uploadKind?: string;
    ruleId?: string;
    requireInteraction?: boolean;
    tag?: string;
    actions?: Array<{ action: string; title: string }>;
  }
): Promise<{ sent: number; failed: number; invalidEndpoints: string[] }> {
  configureVapid();

  let sent = 0;
  let failed = 0;
  const invalidEndpoints: string[] = [];

  const payload = JSON.stringify({
    title,
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    url: "/",
    ...(extraPayload || {})
  });

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth
          }
        },
        payload,
        {
          TTL: 86400,
          urgency: "high"
        }
      );
      sent++;
    } catch (err: unknown) {
      failed++;
      // If subscription expired or unsubscribed (404 or 410 Gone)
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        invalidEndpoints.push(sub.endpoint);
      }
    }
  }

  return { sent, failed, invalidEndpoints };
}
