"use client";

import { useEffect, useRef } from "react";
import { ActiveAlarm, StudyState } from "@/types/tracker";
import { calculateSixDailyAlarms } from "@/lib/sleepSchedule";
import { createDefaultRecord, getTodayDateString } from "@/lib/storage";
import {
  dailySlotToActiveAlarm,
  mergeAlarmPreferences,
  UPLOAD_REMINDER_META,
} from "@/lib/alarmDefaults";
import {
  cancelAllManagedNativeAlarms,
  initNativePushAndAlarms,
  isNativeApp,
  NativeNotificationEventPayload,
  scheduleNativeDailyAlarms,
  scheduleSnoozedWorkCheckin,
} from "@/lib/nativeApp";

export function useNativeAlarms(
  state: StudyState | null,
  onTriggerAlarm: (alarm: ActiveAlarm) => void,
  onOpenAppUpdate?: () => void,
  onQuickWorkCheckin?: (status: "working" | "not_working", slotId?: string) => void
) {
  const latestStateRef = useRef<StudyState | null>(state);
  latestStateRef.current = state;

  const onTriggerAlarmRef = useRef(onTriggerAlarm);
  onTriggerAlarmRef.current = onTriggerAlarm;

  const onOpenAppUpdateRef = useRef(onOpenAppUpdate);
  onOpenAppUpdateRef.current = onOpenAppUpdate;

  const onQuickWorkCheckinRef = useRef(onQuickWorkCheckin);
  onQuickWorkCheckinRef.current = onQuickWorkCheckin;

  // Initialize native notification listeners & FCM registration once
  useEffect(() => {
    if (!isNativeApp()) return;

    let cleanup: (() => void) | undefined;
    initNativePushAndAlarms({
      onAlarmOpen: (payload: NativeNotificationEventPayload) => {
        const current = latestStateRef.current;
        if (!current) return;
        const prefs = mergeAlarmPreferences(current.settings?.alarmPreferences);
        const today = getTodayDateString();
        const rec =
          current.dailyRecords[today] ||
          createDefaultRecord(today, current.settings?.startDate);

        if (payload.kind === "app_update") {
          onOpenAppUpdateRef.current?.();
          return;
        }

        // Handle phone notification quick action buttons directly without popping in-app modals
        if (payload.actionId === "snooze_15m") {
          scheduleSnoozedWorkCheckin(prefs.phonePush?.snoozeMinutes || 15);
          return;
        }
        if (payload.actionId === "working" || payload.actionId === "not_working") {
          onQuickWorkCheckinRef.current?.(payload.actionId, payload.alarmId);
          return;
        }

        // Respect push-only mode for routine work check-in notifications
        if (payload.kind === "work_checkin" && prefs.phonePush?.pushOnlyMode) {
          return;
        }

        if (payload.kind === "work_checkin") {
          onTriggerAlarmRef.current({
            kind: "work_checkin",
            uid: `work-checkin-${Date.now()}`,
            slotId: payload.alarmId || "half1-check1",
            dailyType: "checkin",
            category: "daily",
            title: payload.title || "Are you working?",
            body: payload.body || "Quick focus check-in — are you working right now?",
            label: "Check-in",
            scheduledTimeStr: "Now",
            durationSeconds: 30,
          });
          return;
        }

        if (payload.kind === "upload_log") {
          const rule = prefs.uploadReminders.find((r) => r.id === payload.ruleId);
          const uKind = payload.uploadKind || rule?.kind || "upload_today";
          const meta = UPLOAD_REMINDER_META[uKind];
          onTriggerAlarmRef.current({
            kind: "upload_log",
            uid: `upload-${rule?.id || uKind}`,
            category: "upload_log",
            title: rule?.label || payload.title || meta.label,
            body: rule?.message || payload.body || meta.defaultMessage,
            label: meta.badge,
            scheduledTimeStr: "Now",
            durationSeconds: prefs.categories.upload_log.durationSeconds,
            toneOverride: rule?.tone,
            speakText: rule?.speakText || meta.defaultSpoken,
            uploadKind: uKind,
          });
          return;
        }

        if (payload.kind === "automation_error") {
          onTriggerAlarmRef.current({
            kind: "automation_error",
            uid: `auto-err-native-${Date.now()}`,
            category: "automation_error",
            title: payload.title || "Automation Error Detected",
            body: payload.body || "Something went wrong with your scheduled automation.",
            label: "Error",
            scheduledTimeStr: "Now",
            durationSeconds: prefs.categories.automation_error.durationSeconds,
          });
          return;
        }

        if (payload.kind === "start_automation") {
          onTriggerAlarmRef.current({
            kind: "start_automation",
            uid: `auto-start-native-${today}`,
            category: "start_automation",
            title: payload.title || "Need to Start Automation",
            body:
              payload.body ||
              "Open Control Panel to start your Chrome boxes or local runner.",
            label: "Start",
            scheduledTimeStr: "Now",
            durationSeconds: prefs.categories.start_automation.durationSeconds,
          });
          return;
        }

        if (payload.kind === "custom") {
          const timer = (current.settings?.customTimers || []).find(
            (t) => t.id === payload.customTimerId
          );
          onTriggerAlarmRef.current({
            kind: "custom",
            uid: `custom-${timer?.id || payload.customTimerId || Date.now()}`,
            customTimerId: timer?.id || payload.customTimerId,
            category: "custom",
            title: timer?.label || payload.title || "Scheduled Timer",
            body: payload.body || "Your scheduled alarm is ringing.",
            label: timer?.label || "Custom Timer",
            scheduledTimeStr: timer?.timeHHMM || "Now",
            durationSeconds:
              timer?.durationSeconds ||
              (timer?.mode === "buzz_3m"
                ? 180
                : timer?.mode === "buzz_30s"
                ? 30
                : prefs.categories.custom.durationSeconds),
            toneOverride: timer?.tone,
            speakText: timer?.speakText,
          });
          return;
        }

        if (payload.alarmId) {
          const alarms = calculateSixDailyAlarms(
            rec.sleepStartTime,
            rec.sleepEndTime,
            today
          );
          const matched = alarms.find((a) => a.id === payload.alarmId);
          if (matched) {
            onTriggerAlarmRef.current(dailySlotToActiveAlarm(matched));
          }
        }
      },
    }).then((fn) => {
      cleanup = fn;
    });

    return () => {
      cleanup?.();
    };
  }, [Boolean(state)]);

  const lastScheduleSigRef = useRef<string>("");

  // Keep native local alarms synced ONLY when actual schedule inputs change
  // (never wipe/reschedule on every daily log edit, water tap, or work check-in response!)
  useEffect(() => {
    if (!state || !isNativeApp()) return;
    const prefs = mergeAlarmPreferences(state.settings?.alarmPreferences);
    const today = getTodayDateString();
    const rec =
      state.dailyRecords[today] ||
      createDefaultRecord(today, state.settings?.startDate);

    // Exclude volatile timestamps so cloud push status updates don't churn local alarms
    const phonePushSig = prefs.phonePush
      ? {
          enabled: prefs.phonePush.enabled,
          workCheckinEnabled: prefs.phonePush.workCheckinEnabled,
          workCheckinIntervalMinutes: prefs.phonePush.workCheckinIntervalMinutes,
          workCheckinStartHHMM: prefs.phonePush.workCheckinStartHHMM,
          workCheckinEndHHMM: prefs.phonePush.workCheckinEndHHMM,
          quietHoursEnabled: prefs.phonePush.quietHoursEnabled,
          quietHoursStartHHMM: prefs.phonePush.quietHoursStartHHMM,
          quietHoursEndHHMM: prefs.phonePush.quietHoursEndHHMM,
          quickActionsEnabled: prefs.phonePush.quickActionsEnabled,
          snoozeMinutes: prefs.phonePush.snoozeMinutes,
        }
      : null;

    const sig = JSON.stringify({
      today,
      isSleeping: Boolean(state.activeSleep?.isSleeping),
      quietDuringSleep: prefs.quietDuringSleep,
      sleepStartTime: rec.sleepStartTime || "",
      sleepEndTime: rec.sleepEndTime || "",
      customTimers: (state.settings?.customTimers || []).map((t) => ({
        id: t.id,
        label: t.label,
        timeHHMM: t.timeHHMM,
        mode: t.mode,
        enabled: t.enabled,
        repeatDaily: t.repeatDaily,
        daysOfWeek: t.daysOfWeek,
      })),
      uploadReminders: (prefs.uploadReminders || []).map((r) => ({
        id: r.id,
        label: r.label,
        timeHHMM: r.timeHHMM,
        daysOfWeek: r.daysOfWeek,
        enabled: r.enabled,
        kind: r.kind,
      })),
      categoriesEnabled: Object.fromEntries(
        Object.entries(prefs.categories).map(([k, v]) => [k, v.enabled])
      ),
      startCheck: {
        enabled: prefs.automationAlerts.enabled,
        alertOnNeedsStart: prefs.automationAlerts.alertOnNeedsStart,
        dailyStartCheckTimeHHMM: prefs.automationAlerts.dailyStartCheckTimeHHMM,
      },
      phonePush: phonePushSig,
    });

    if (sig === lastScheduleSigRef.current) {
      return;
    }
    lastScheduleSigRef.current = sig;

    if (state.activeSleep?.isSleeping && prefs.quietDuringSleep) {
      cancelAllManagedNativeAlarms(false);
      return;
    }

    const alarms = calculateSixDailyAlarms(
      rec.sleepStartTime,
      rec.sleepEndTime,
      today,
      new Date()
    );

    scheduleNativeDailyAlarms(
      alarms,
      state.settings?.customTimers || [],
      today,
      prefs
    );
  }, [
    state?.activeSleep?.isSleeping,
    state?.settings?.customTimers,
    state?.settings?.alarmPreferences,
    state?.dailyRecords,
  ]);
}
