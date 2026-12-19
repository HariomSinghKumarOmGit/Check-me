"use client";

import { useEffect } from "react";
import { AlarmSlotId, StudyState } from "@/types/tracker";
import { calculateSixDailyAlarms, DailyAlarmSlot } from "@/lib/sleepSchedule";
import { createDefaultRecord, getTodayDateString } from "@/lib/storage";
import {
  initNativePushAndAlarms,
  isNativeApp,
  scheduleNativeDailyAlarms,
} from "@/lib/nativeApp";

export function useNativeAlarms(
  state: StudyState | null,
  onTriggerAlarm: (alarm: DailyAlarmSlot) => void
) {
  // Initialize native notification listeners & FCM registration once
  useEffect(() => {
    if (!isNativeApp()) return;

    let cleanup: (() => void) | undefined;
    initNativePushAndAlarms({
      onAlarmOpen: (alarmId: AlarmSlotId) => {
        if (!state) return;
        const today = getTodayDateString();
        const rec =
          state.dailyRecords[today] ||
          createDefaultRecord(today, state.settings?.startDate);
        const alarms = calculateSixDailyAlarms(
          rec.sleepStartTime,
          rec.sleepEndTime,
          today
        );
        const matched = alarms.find((a) => a.id === alarmId);
        if (matched) onTriggerAlarm(matched);
      },
    }).then((fn) => {
      cleanup = fn;
    });

    return () => {
      cleanup?.();
    };
  }, [Boolean(state), onTriggerAlarm]);

  // Keep native local alarms synced whenever sleep schedule or custom timers change
  useEffect(() => {
    if (!state || !isNativeApp()) return;
    if (state.activeSleep?.isSleeping) return;

    const today = getTodayDateString();
    const rec =
      state.dailyRecords[today] ||
      createDefaultRecord(today, state.settings?.startDate);
    const alarms = calculateSixDailyAlarms(
      rec.sleepStartTime,
      rec.sleepEndTime,
      today,
      new Date()
    );

    scheduleNativeDailyAlarms(alarms, state.settings?.customTimers || [], today);
  }, [
    state?.activeSleep?.isSleeping,
    state?.settings?.customTimers,
    state?.dailyRecords,
  ]);
}
