import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { PushNotifications } from "@capacitor/push-notifications";
import { AlarmSlotId, CustomScheduledTimer } from "@/types/tracker";
import { DailyAlarmSlot } from "@/lib/sleepSchedule";
import { saveFcmTokenToSupabase } from "@/lib/supabaseClient";

const ALARM_CHANNEL_ID = "check_me_alarms";
const FCM_TOKEN_KEY = "check_me_fcm_token";

// Stable numeric IDs for Android/iOS LocalNotifications
const DAILY_ALARM_IDS: Record<string, number> = {
  reset_1: 1001,
  reset_2: 1002,
  reset_3: 1003,
  checkin_1: 1004,
  checkin_2: 1005,
  checkin_3: 1006,
};

function customTimerNumericId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return 2000 + (Math.abs(hash) % 10000);
}

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  return Capacitor.isNativePlatform();
}

export function getSavedFcmToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(FCM_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function ensureNativeNotificationChannel(): Promise<void> {
  if (!isNativeApp() || Capacitor.getPlatform() !== "android") return;
  try {
    await LocalNotifications.createChannel({
      id: ALARM_CHANNEL_ID,
      name: "Check me Alarms",
      description: "High-priority study alarms and check-in reminders",
      importance: 5, // MAX importance for heads-up alarm alerts
      visibility: 1, // Public on lock screen
      sound: "default",
      vibration: true,
      lights: true,
      lightColor: "#3b82f6",
    });
  } catch (err) {
    console.warn("Could not create Android alarm channel:", err);
  }
}

export async function requestNativeNotificationPermissions(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const localPerm = await LocalNotifications.requestPermissions();
    const localGranted = localPerm.display === "granted";

    // Push permission request (works even before Firebase config is added)
    await PushNotifications.requestPermissions().catch(() => null);
    return localGranted;
  } catch (err) {
    console.warn("Native notification permission error:", err);
    return false;
  }
}

export async function initNativePushAndAlarms(callbacks: {
  onAlarmOpen?: (alarmId: AlarmSlotId) => void;
  onFcmToken?: (token: string) => void;
}): Promise<() => void> {
  if (!isNativeApp()) return () => {};

  const cleanups: Array<() => void> = [];

  try {
    await ensureNativeNotificationChannel();
    await requestNativeNotificationPermissions();

    // Listen to local alarm taps
    const localActionSub = await LocalNotifications.addListener(
      "localNotificationActionPerformed",
      (event) => {
        const alarmId = event.notification?.extra?.alarmId as AlarmSlotId | undefined;
        if (alarmId) {
          callbacks.onAlarmOpen?.(alarmId);
        }
      }
    );
    cleanups.push(() => localActionSub.remove());

    // Register FCM push token (succeeds once google-services.json / GoogleService-Info.plist is added)
    const regSub = await PushNotifications.addListener("registration", (token) => {
      try {
        localStorage.setItem(FCM_TOKEN_KEY, token.value);
      } catch {
        // ignore storage errors
      }
      console.log("[Check me] FCM device token:", token.value);
      // Persist token to Supabase so GitHub Actions cron can send FCM notifications
      saveFcmTokenToSupabase(token.value).catch(() => {});
      callbacks.onFcmToken?.(token.value);
    });
    cleanups.push(() => regSub.remove());

    const regErrSub = await PushNotifications.addListener("registrationError", (err) => {
      console.warn(
        "[Check me] FCM registration skipped/failed (add Firebase google-services.json / GoogleService-Info.plist):",
        err.error
      );
    });
    cleanups.push(() => regErrSub.remove());

    const pushActionSub = await PushNotifications.addListener(
      "pushNotificationActionPerformed",
      (action) => {
        const data = action.notification?.data as Record<string, string> | undefined;
        const alarmId = data?.alarmId as AlarmSlotId | undefined;
        if (alarmId) {
          callbacks.onAlarmOpen?.(alarmId);
        }
      }
    );
    cleanups.push(() => pushActionSub.remove());

    // Call register safely; won't crash if Firebase isn't configured yet
    await PushNotifications.register().catch((err) => {
      console.warn("[Check me] PushNotifications.register skipped:", err);
    });
  } catch (err) {
    console.warn("[Check me] initNativePushAndAlarms error:", err);
  }

  return () => {
    for (const fn of cleanups) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
  };
}

export async function scheduleNativeDailyAlarms(
  alarms: DailyAlarmSlot[],
  customTimers: CustomScheduledTimer[] = [],
  todayStr: string
): Promise<void> {
  if (!isNativeApp()) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") return;

    await ensureNativeNotificationChannel();

    const nowMs = Date.now();
    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { at: Date; allowWhileIdle: true };
      channelId: string;
      extra: Record<string, string>;
      smallIcon?: string;
    }> = [];

    // Cancel previously scheduled alarms managed by us
    const idsToCancel = [
      ...Object.values(DAILY_ALARM_IDS).map((id) => ({ id })),
      ...customTimers.map((t) => ({ id: customTimerNumericId(t.id) })),
    ];
    if (idsToCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: idsToCancel }).catch(() => {});
    }

    // 1. Schedule the 6 daily sleep-derived alarms
    for (const alarm of alarms) {
      if (!alarm.scheduledIso) continue;
      const fireAt = new Date(alarm.scheduledIso);
      if (isNaN(fireAt.getTime()) || fireAt.getTime() <= nowMs + 1000) continue;

      notifications.push({
        id: DAILY_ALARM_IDS[alarm.id] || 1099,
        title: alarm.title,
        body: alarm.body,
        schedule: { at: fireAt, allowWhileIdle: true },
        channelId: ALARM_CHANNEL_ID,
        extra: { alarmId: alarm.id, date: todayStr },
      });
    }

    // 2. Schedule enabled custom timers
    for (const timer of customTimers) {
      if (!timer.enabled || !timer.timeHHMM?.includes(":")) continue;
      const [hh, mm] = timer.timeHHMM.split(":").map((n) => parseInt(n, 10));
      if (isNaN(hh) || isNaN(mm)) continue;

      const fireAt = new Date();
      fireAt.setHours(hh, mm, 0, 0);
      if (fireAt.getTime() <= nowMs + 1000) {
        if (timer.repeatDaily) {
          fireAt.setDate(fireAt.getDate() + 1);
        } else {
          continue;
        }
      }

      notifications.push({
        id: customTimerNumericId(timer.id),
        title: timer.label || "Check me Timer",
        body:
          timer.mode === "buzz_3m"
            ? "Reset to work alarm (3m buzz)"
            : timer.mode === "buzz_30s"
            ? "Working check-in alarm (30s buzz)"
            : "Scheduled study timer",
        schedule: { at: fireAt, allowWhileIdle: true },
        channelId: ALARM_CHANNEL_ID,
        extra: { customTimerId: timer.id, date: todayStr },
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch (err) {
    console.warn("[Check me] scheduleNativeDailyAlarms error:", err);
  }
}

export async function showNativeTestAlarm(title: string, body: string): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const granted = await requestNativeNotificationPermissions();
    if (!granted) return false;
    await ensureNativeNotificationChannel();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title,
          body,
          schedule: { at: new Date(Date.now() + 1000), allowWhileIdle: true },
          channelId: ALARM_CHANNEL_ID,
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}
