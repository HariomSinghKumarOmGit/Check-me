import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { PushNotifications } from "@capacitor/push-notifications";
import {
  ActiveAlarmKind,
  AlarmPreferences,
  AlarmSlotId,
  CustomScheduledTimer,
  UploadReminderKind,
} from "@/types/tracker";
import { DailyAlarmSlot } from "@/lib/sleepSchedule";
import { saveFcmTokenToSupabase } from "@/lib/supabaseClient";
import { isDayAllowed, mergeAlarmPreferences } from "@/lib/alarmDefaults";

// Versioned channel IDs: Android locks notification sound per channel after creation,
// so using _v2 guarantees phones switch away from the old default sound immediately.
const ALARM_CHANNEL_ID = "check_me_alarms_v2";
const ERROR_CHANNEL_ID = "check_me_errors_v2";
const UPLOAD_CHANNEL_ID = "check_me_upload_logs_v2";
const LEGACY_CHANNEL_IDS = ["check_me_alarms", "check_me_errors", "check_me_upload_logs"];

// Bundled in android/app/src/main/res/raw/
const ALARM_SOUND = "check_me_alarm.wav";
const ERROR_SOUND = "check_me_error.wav";
const UPLOAD_SOUND = "check_me_upload.wav";

const FCM_TOKEN_KEY = "check_me_fcm_token";
const SCHEDULED_IDS_KEY = "check_me_native_scheduled_ids";

// Exact match with AlarmSlotId in sleepSchedule.ts / types/tracker.ts
const DAILY_ALARM_IDS: Record<AlarmSlotId, number> = {
  "half1-reset": 1001,
  "half1-check1": 1002,
  "half1-check2": 1003,
  "half2-reset": 1004,
  "half2-check1": 1005,
  "half2-check2": 1006,
};

function stableNumericId(prefix: number, id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return prefix + (Math.abs(hash) % 9000);
}

function loadPreviousScheduledIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SCHEDULED_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

function saveScheduledIds(ids: number[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SCHEDULED_IDS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export interface NativeNotificationEventPayload {
  kind: ActiveAlarmKind | "app_update";
  alarmId?: AlarmSlotId;
  ruleId?: string;
  uploadKind?: UploadReminderKind;
  customTimerId?: string;
  actionId?: string;
  title?: string;
  body?: string;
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

/**
 * Fires an immediate native Android/iOS notification using Capacitor LocalNotifications
 * (never relies on WebView ServiceWorker or /api/push/test) and verifies/syncs the FCM token.
 */
export async function sendNativeTestNotification(
  title: string,
  body: string,
  passcode = "TRACKER-2026"
): Promise<{ success: boolean; message: string; hasFcmToken: boolean; fcmSynced: boolean }> {
  if (!isNativeApp()) {
    return {
      success: false,
      message: "Not running in native app.",
      hasFcmToken: false,
      fcmSynced: false,
    };
  }

  try {
    await ensureNativeNotificationChannel();
    const granted = await requestNativeNotificationPermissions();
    if (!granted) {
      return {
        success: false,
        message: "Notifications are blocked. Enable them in Android Settings → Apps → Check me → Notifications.",
        hasFcmToken: Boolean(getSavedFcmToken()),
        fcmSynced: false,
      };
    }

    // Attempt FCM registration refresh if no token saved yet
    let token = getSavedFcmToken();
    if (!token) {
      await PushNotifications.register().catch(() => {});
      await new Promise((r) => setTimeout(r, 1200));
      token = getSavedFcmToken();
    }

    const fcmSynced = token ? await saveFcmTokenToSupabase(token, passcode) : false;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Date.now() % 100000) + 50000,
          title,
          body,
          channelId: ALARM_CHANNEL_ID,
          sound: ALARM_SOUND,
          schedule: { at: new Date(Date.now() + 800), allowWhileIdle: true },
          extra: { alarmKind: "daily", source: "native_test" },
        },
      ],
    });

    const fcmStatus = fcmSynced
      ? "Cloud FCM connected & synced to Supabase!"
      : token
      ? "Local alert sent! (FCM token exists locally, Supabase sync failed — check internet/keys.)"
      : "Local alert sent! (Cloud FCM token not generated yet — check GOOGLE_SERVICES_JSON_BASE64 in APK build.)";

    return {
      success: true,
      message: fcmStatus,
      hasFcmToken: Boolean(token),
      fcmSynced,
    };
  } catch (err) {
    return {
      success: false,
      message: `Native notification error: ${err instanceof Error ? err.message : String(err)}`,
      hasFcmToken: Boolean(getSavedFcmToken()),
      fcmSynced: false,
    };
  }
}

export async function ensureNativeNotificationChannel(): Promise<void> {
  if (!isNativeApp() || Capacitor.getPlatform() !== "android") return;
  try {
    await Promise.all([
      ...LEGACY_CHANNEL_IDS.map((id) => LocalNotifications.deleteChannel({ id }).catch(() => {})),
      LocalNotifications.createChannel({
        id: ALARM_CHANNEL_ID,
        name: "Check me Alarms",
        description: "High-priority study alarms and check-in reminders (custom tone)",
        importance: 5, // MAX importance for heads-up alarm alerts
        visibility: 1, // Public on lock screen
        sound: ALARM_SOUND,
        vibration: true,
        lights: true,
        lightColor: "#3b82f6",
      }),
      LocalNotifications.createChannel({
        id: ERROR_CHANNEL_ID,
        name: "Automation Errors",
        description: "Urgent alerts when a post fails or Chrome needs attention (custom alert)",
        importance: 5,
        visibility: 1,
        sound: ERROR_SOUND,
        vibration: true,
        lights: true,
        lightColor: "#ef4444",
      }),
      LocalNotifications.createChannel({
        id: UPLOAD_CHANNEL_ID,
        name: "Upload & Daily Logs",
        description: "Reminders for 1st log, 2nd log, what's in mind & platforms (custom chime)",
        importance: 4,
        visibility: 1,
        sound: UPLOAD_SOUND,
        vibration: true,
        lights: true,
        lightColor: "#6366f1",
      }),
    ]);
  } catch (err) {
    console.warn("Could not create Android notification channels:", err);
  }
}

async function ensureNativeActionTypes(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: "CHECKIN_ACTIONS",
          actions: [
            { id: "working", title: "Working" },
            { id: "not_working", title: "Not working" },
            { id: "snooze_15m", title: "Snooze 15m" },
          ],
        },
        {
          id: "UPLOAD_ACTIONS",
          actions: [
            { id: "write_logs", title: "Write Logs" },
            { id: "snooze", title: "Snooze" },
          ],
        },
        {
          id: "AUTO_ACTIONS",
          actions: [
            { id: "open_panel", title: "Open Panel" },
            { id: "dismiss", title: "Dismiss" },
          ],
        },
      ],
    });
  } catch {
    // Some Android/iOS versions silently ignore action registration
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
  onAlarmOpen?: (payload: NativeNotificationEventPayload) => void;
  onFcmToken?: (token: string) => void;
}): Promise<() => void> {
  if (!isNativeApp()) return () => {};

  const cleanups: Array<() => void> = [];

  try {
    await ensureNativeNotificationChannel();
    await ensureNativeActionTypes();
    await requestNativeNotificationPermissions();

    // Listen to local alarm taps
    const localActionSub = await LocalNotifications.addListener(
      "localNotificationActionPerformed",
      (event) => {
        const extra = (event.notification?.extra || {}) as Record<string, string>;
        const kind = (extra.alarmKind as ActiveAlarmKind) || "daily";
        callbacks.onAlarmOpen?.({
          kind,
          alarmId: extra.alarmId as AlarmSlotId | undefined,
          ruleId: extra.ruleId,
          uploadKind: extra.uploadKind as UploadReminderKind | undefined,
          customTimerId: extra.customTimerId,
          actionId: event.actionId,
          title: event.notification?.title,
          body: event.notification?.body,
        });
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
        const data = (action.notification?.data || {}) as Record<string, string>;
        const kind = (data.alarmKind as ActiveAlarmKind | "app_update") || "daily";
        callbacks.onAlarmOpen?.({
          kind,
          alarmId: data.alarmId as AlarmSlotId | undefined,
          ruleId: data.ruleId,
          uploadKind: data.uploadKind as UploadReminderKind | undefined,
          customTimerId: data.customTimerId,
          actionId: action.actionId,
          title: action.notification?.title,
          body: action.notification?.body,
        });
      }
    );
    cleanups.push(() => pushActionSub.remove());

    // Re-sync any previously cached FCM token on startup in case prior sync was offline
    const cachedToken = getSavedFcmToken();
    if (cachedToken) {
      saveFcmTokenToSupabase(cachedToken).catch(() => {});
      callbacks.onFcmToken?.(cachedToken);
    }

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

function getNextScheduledDate(
  timeHHMM: string,
  daysOfWeek: number[] | undefined,
  repeat: boolean,
  nowMs: number
): Date | null {
  if (!timeHHMM || !timeHHMM.includes(":")) return null;
  const [hh, mm] = timeHHMM.split(":").map((n) => parseInt(n, 10));
  if (isNaN(hh) || isNaN(mm)) return null;

  for (let offset = 0; offset < 7; offset++) {
    const candidate = new Date();
    candidate.setHours(hh, mm, 0, 0);
    candidate.setDate(candidate.getDate() + offset);
    if (candidate.getTime() <= nowMs + 1000) continue;
    if (!repeat && offset > 0) return null;
    if (isDayAllowed(daysOfWeek, candidate)) return candidate;
    if (!repeat) return null;
  }
  return null;
}

export interface NativePushDiagnostics {
  isNative: boolean;
  notificationPermission: string;
  hasFcmToken: boolean;
  pendingCount: number;
  pendingWorkCheckinCount: number;
}

export async function getNativePushDiagnostics(): Promise<NativePushDiagnostics> {
  if (!isNativeApp()) {
    return {
      isNative: false,
      notificationPermission: "web",
      hasFcmToken: false,
      pendingCount: 0,
      pendingWorkCheckinCount: 0,
    };
  }
  try {
    const [perm, pending] = await Promise.all([
      LocalNotifications.checkPermissions().catch(() => ({ display: "unknown" })),
      LocalNotifications.getPending().catch(() => ({ notifications: [] })),
    ]);
    const list = pending.notifications || [];
    const workCount = list.filter((n) => n.id >= 30001 && n.id <= 30999).length;
    return {
      isNative: true,
      notificationPermission: perm.display || "unknown",
      hasFcmToken: Boolean(getSavedFcmToken()),
      pendingCount: list.length,
      pendingWorkCheckinCount: workCount,
    };
  } catch {
    return {
      isNative: true,
      notificationPermission: "unknown",
      hasFcmToken: Boolean(getSavedFcmToken()),
      pendingCount: 0,
      pendingWorkCheckinCount: 0,
    };
  }
}

export async function sendNativeWorkCheckinTest(
  intervalMinutes = 5,
  snoozeMinutes = 15,
  quickActionsEnabled = true
): Promise<{ success: boolean; message: string }> {
  if (!isNativeApp()) {
    return {
      success: false,
      message: "Open the Android app to test native phone push check-ins.",
    };
  }
  try {
    await ensureNativeNotificationChannel();
    await ensureNativeActionTypes();
    const granted = await requestNativeNotificationPermissions();
    if (!granted) {
      return {
        success: false,
        message: "Notifications blocked in Android Settings. Enable them first.",
      };
    }
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9998,
          title: "Are you working?",
          body: `Test (${intervalMinutes}m mode) — tap Working, Not working, or Snooze ${snoozeMinutes}m.`,
          schedule: { at: new Date(Date.now() + 1200), allowWhileIdle: true },
          channelId: ALARM_CHANNEL_ID,
          sound: ALARM_SOUND,
          actionTypeId: quickActionsEnabled ? "CHECKIN_ACTIONS" : undefined,
          extra: {
            alarmKind: "work_checkin",
            alarmId: "half1-check1",
            source: "manual_test",
          },
        },
      ],
    });
    return {
      success: true,
      message: "Sent! Check your phone notification shade in ~1 second.",
    };
  } catch (err) {
    return {
      success: false,
      message: `Test failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function forceSyncFcmTokenToSupabase(
  passcode = "TRACKER-2026"
): Promise<{ success: boolean; message: string; hasFcmToken: boolean }> {
  if (!isNativeApp()) {
    return {
      success: false,
      message: "FCM registration only runs inside the installed Android/iOS app.",
      hasFcmToken: false,
    };
  }
  try {
    await requestNativeNotificationPermissions();
    let token = getSavedFcmToken();
    if (!token) {
      await PushNotifications.register().catch(() => {});
      await new Promise((r) => setTimeout(r, 1500));
      token = getSavedFcmToken();
    }
    if (!token) {
      return {
        success: false,
        message: "No FCM token from Firebase yet. Check internet & Google Play Services.",
        hasFcmToken: false,
      };
    }
    const ok = await saveFcmTokenToSupabase(token, passcode);
    return {
      success: ok,
      message: ok
        ? "FCM token synced to Supabase! GitHub Actions can now reach this phone."
        : "Got FCM token, but Supabase sync failed. Check internet connection.",
      hasFcmToken: true,
    };
  } catch (err) {
    return {
      success: false,
      message: `FCM sync error: ${err instanceof Error ? err.message : String(err)}`,
      hasFcmToken: Boolean(getSavedFcmToken()),
    };
  }
}

export async function cancelAllManagedNativeAlarms(preserveSnooze = false): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const pending = await LocalNotifications.getPending().catch(() => ({ notifications: [] }));
    const idSet = new Set<number>([
      ...Object.values(DAILY_ALARM_IDS),
      ...loadPreviousScheduledIds(),
      ...(pending.notifications || []).map((n) => n.id),
    ]);
    // Preserve one-off test alarm ids (9998, 9999) and optionally active snooze (30999)
    const idsToCancel = Array.from(idSet)
      .filter((id) => id !== 9999 && id !== 9998 && (!preserveSnooze || id !== 30999))
      .map((id) => ({ id }));
    if (idsToCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: idsToCancel }).catch(() => {});
    }
    saveScheduledIds([]);
  } catch (err) {
    console.warn("[Check me] cancelAllManagedNativeAlarms error:", err);
  }
}

function isMinutesInWindow(totalMins: number, startHHMM: string, endHHMM: string): boolean {
  const [sh, sm] = (startHHMM || "").split(":").map((n) => parseInt(n, 10));
  const [eh, em] = (endHHMM || "").split(":").map((n) => parseInt(n, 10));
  if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return true;
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start === end) return true;
  if (start < end) return totalMins >= start && totalMins <= end;
  return totalMins >= start || totalMins <= end;
}

export async function scheduleSnoozedWorkCheckin(minutes = 15): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await ensureNativeNotificationChannel();
    await ensureNativeActionTypes();
    const fireAt = new Date(Date.now() + Math.max(1, minutes) * 60 * 1000);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 30999,
          title: "Are you working?",
          body: `Snooze ended (${minutes}m) — back on track?`,
          schedule: { at: fireAt, allowWhileIdle: true },
          channelId: ALARM_CHANNEL_ID,
          sound: ALARM_SOUND,
          actionTypeId: "CHECKIN_ACTIONS",
          extra: {
            alarmKind: "work_checkin",
            source: "snooze",
          },
        },
      ],
    });
  } catch (err) {
    console.warn("[Check me] scheduleSnoozedWorkCheckin error:", err);
  }
}

export async function scheduleNativeDailyAlarms(
  alarms: DailyAlarmSlot[],
  customTimers: CustomScheduledTimer[] = [],
  todayStr: string,
  alarmPreferencesInput?: AlarmPreferences | null
): Promise<void> {
  if (!isNativeApp()) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") return;

    await ensureNativeNotificationChannel();
    await ensureNativeActionTypes();

    // Always cancel previously scheduled IDs, preserving any active snooze (30999)
    await cancelAllManagedNativeAlarms(true);

    const prefs = mergeAlarmPreferences(alarmPreferencesInput);
    const phonePush = prefs.phonePush;
    if (phonePush && !phonePush.enabled) {
      return;
    }
    const nowMs = Date.now();
    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { at: Date; allowWhileIdle: true };
      channelId: string;
      sound?: string;
      actionTypeId?: string;
      extra: Record<string, string>;
    }> = [];

    // 1. Schedule the 6 daily sleep-derived alarms
    if (prefs.categories.daily.enabled) {
      for (const alarm of alarms) {
        if (!alarm.scheduledIso) continue;
        const fireAt = new Date(alarm.scheduledIso);
        if (isNaN(fireAt.getTime()) || fireAt.getTime() <= nowMs + 1000) continue;

        notifications.push({
          id: DAILY_ALARM_IDS[alarm.id],
          title: alarm.title,
          body: alarm.body,
          schedule: { at: fireAt, allowWhileIdle: true },
          channelId: ALARM_CHANNEL_ID,
          sound: ALARM_SOUND,
          actionTypeId: alarm.type === "checkin" ? "CHECKIN_ACTIONS" : undefined,
          extra: {
            alarmKind: "daily",
            alarmId: alarm.id,
            date: todayStr,
          },
        });
      }
    }

    // 2. Schedule enabled custom timers
    if (prefs.categories.custom.enabled) {
      for (const timer of customTimers) {
        if (!timer.enabled) continue;
        const repeat = timer.repeatDaily || (timer.daysOfWeek && timer.daysOfWeek.length > 0);
        const fireAt = getNextScheduledDate(timer.timeHHMM, timer.daysOfWeek, Boolean(repeat), nowMs);
        if (!fireAt) continue;

        notifications.push({
          id: stableNumericId(2000, timer.id),
          title: timer.label || "Check me Timer",
          body:
            timer.speakText ||
            (timer.mode === "buzz_3m"
              ? "Reset to work alarm (3m buzz)"
              : timer.mode === "buzz_30s"
              ? "Working check-in alarm (30s buzz)"
              : "Scheduled study timer"),
          schedule: { at: fireAt, allowWhileIdle: true },
          channelId: ALARM_CHANNEL_ID,
          sound: ALARM_SOUND,
          extra: {
            alarmKind: "custom",
            customTimerId: timer.id,
            date: todayStr,
          },
        });
      }
    }

    // 3. Schedule Upload & Daily Log prompt reminders
    if (prefs.categories.upload_log.enabled) {
      for (const rule of prefs.uploadReminders) {
        if (!rule.enabled) continue;
        const fireAt = getNextScheduledDate(rule.timeHHMM, rule.daysOfWeek, true, nowMs);
        if (!fireAt) continue;

        notifications.push({
          id: stableNumericId(12000, rule.id),
          title: rule.label || "Upload & Log Check-in",
          body:
            rule.message ||
            "Time to write your 1st log, 2nd log, what's in mind & pick what to post on.",
          schedule: { at: fireAt, allowWhileIdle: true },
          channelId: UPLOAD_CHANNEL_ID,
          sound: UPLOAD_SOUND,
          actionTypeId: "UPLOAD_ACTIONS",
          extra: {
            alarmKind: "upload_log",
            ruleId: rule.id,
            uploadKind: rule.kind,
            date: todayStr,
          },
        });
      }
    }

    // 4. Schedule Daily "Start Automation" check-in reminder
    if (
      prefs.categories.start_automation.enabled &&
      prefs.automationAlerts.enabled &&
      prefs.automationAlerts.alertOnNeedsStart &&
      prefs.automationAlerts.dailyStartCheckTimeHHMM
    ) {
      const fireAt = getNextScheduledDate(
        prefs.automationAlerts.dailyStartCheckTimeHHMM,
        [0, 1, 2, 3, 4, 5, 6],
        true,
        nowMs
      );
      if (fireAt) {
        notifications.push({
          id: 22001,
          title: "Start Daily Automation?",
          body: "Check your Mac runner & Chrome boxes so today's posts and clips go out on time.",
          schedule: { at: fireAt, allowWhileIdle: true },
          channelId: ERROR_CHANNEL_ID,
          sound: ERROR_SOUND,
          actionTypeId: "AUTO_ACTIONS",
          extra: {
            alarmKind: "start_automation",
            date: todayStr,
          },
        });
      }
    }

    // 5. Schedule exact native 5-min (or configured interval) "Are you working?" phone push check-ins
    if (phonePush?.workCheckinEnabled) {
      const intervalMin = Math.max(5, Number(phonePush.workCheckinIntervalMinutes) || 5);
      const intervalMs = intervalMin * 60 * 1000;
      // Align next tick to interval boundary for crisp predictable timing
      const firstTickMs = Math.ceil((nowMs + 5000) / intervalMs) * intervalMs;
      const maxSlots = 24; // Keeps Android AlarmManager light; refreshes whenever app opens/syncs
      let added = 0;
      for (let i = 0; i < 96 && added < maxSlots; i++) {
        const fireAt = new Date(firstTickMs + i * intervalMs);
        const mins = fireAt.getHours() * 60 + fireAt.getMinutes();
        if (!isMinutesInWindow(mins, phonePush.workCheckinStartHHMM, phonePush.workCheckinEndHHMM)) {
          continue;
        }
        if (
          phonePush.quietHoursEnabled &&
          isMinutesInWindow(mins, phonePush.quietHoursStartHHMM, phonePush.quietHoursEndHHMM)
        ) {
          continue;
        }
        added++;
        notifications.push({
          id: 30000 + added,
          title: "Are you working?",
          body: `Every ${intervalMin}m focus check-in — tap Working, Not working, or Snooze ${phonePush.snoozeMinutes || 15}m.`,
          schedule: { at: fireAt, allowWhileIdle: true },
          channelId: ALARM_CHANNEL_ID,
          sound: ALARM_SOUND,
          actionTypeId: phonePush.quickActionsEnabled ? "CHECKIN_ACTIONS" : undefined,
          extra: {
            alarmKind: "work_checkin",
            alarmId: "half1-check1",
            date: todayStr,
            source: "native_interval",
          },
        });
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
      saveScheduledIds(notifications.map((n) => n.id));
    }
  } catch (err) {
    console.warn("[Check me] scheduleNativeDailyAlarms error:", err);
  }
}

export async function showNativeTestAlarm(
  title: string,
  body: string,
  kind: ActiveAlarmKind = "daily"
): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const granted = await requestNativeNotificationPermissions();
    if (!granted) return false;
    await ensureNativeNotificationChannel();
    const channelId =
      kind === "automation_error"
        ? ERROR_CHANNEL_ID
        : kind === "upload_log"
        ? UPLOAD_CHANNEL_ID
        : ALARM_CHANNEL_ID;
    const sound =
      kind === "automation_error"
        ? ERROR_SOUND
        : kind === "upload_log"
        ? UPLOAD_SOUND
        : ALARM_SOUND;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title,
          body,
          schedule: { at: new Date(Date.now() + 1000), allowWhileIdle: true },
          channelId,
          sound,
          extra: { alarmKind: kind },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}
