"use client";

import { useEffect, useRef } from "react";
import { StudyState, DailyTrackingRecord, CustomScheduledTimer, ScheduledPriority } from "@/types/tracker";
import { createDefaultRecord, getTodayDateString } from "@/lib/storage";
import { calculateSixDailyAlarms, DailyAlarmSlot, formatTimeAMPM } from "@/lib/sleepSchedule";
import { playAppleHapticChime, showBrowserNotification } from "@/lib/notifications";

export function useReminderPolling(
  state: StudyState | null,
  persistState: (newState: StudyState, immediateCloudSync?: boolean) => void,
  onTriggerAlarm?: (alarm: DailyAlarmSlot) => void
) {
  const latestStateRef = useRef<StudyState | null>(null);
  latestStateRef.current = state;

  const onTriggerAlarmRef = useRef(onTriggerAlarm);
  onTriggerAlarmRef.current = onTriggerAlarm;

  useEffect(() => {
    if (!state) return;

    const checkDailyAlarms = () => {
      const currentState = latestStateRef.current;
      if (!currentState) return;

      // Don't fire alarms while actively marked as sleeping
      if (currentState.activeSleep?.isSleeping) return;

      const today = getTodayDateString();
      const rec =
        currentState.dailyRecords[today] ||
        createDefaultRecord(today, currentState.settings?.startDate);

      const triggered = rec.alarmsTriggeredToday || [];
      const alarms = calculateSixDailyAlarms(
        rec.sleepStartTime,
        rec.sleepEndTime,
        today,
        new Date()
      );

      // Find the first due alarm that hasn't been triggered yet today
      const dueAlarm = alarms.find(
        (slot) => slot.isDue && !triggered.includes(slot.id)
      );

      if (dueAlarm) {
        // Mark triggered immediately so it doesn't double-fire
        const nextRec: DailyTrackingRecord = {
          ...rec,
          alarmsTriggeredToday: [...triggered, dueAlarm.id],
          updatedAt: new Date().toISOString()
        };

        const nextState: StudyState = {
          ...currentState,
          dailyRecords: {
            ...currentState.dailyRecords,
            [today]: nextRec
          }
        };
        persistState(nextState, true);

        // Show persistent OS notification
        showBrowserNotification(dueAlarm.title, {
          body: dueAlarm.body,
          tag: `alarm-${dueAlarm.id}-${today}`,
          requireInteraction: true
        });

        // Trigger in-app continuous buzzing alarm overlay (3m for reset, 30s for check-in)
        onTriggerAlarmRef.current?.(dueAlarm);
        return;
      }

      // Check user's custom scheduled timers from Settings
      const customTimers = currentState.settings?.customTimers || [];
      const now = new Date();
      const nowMs = now.getTime();
      const CUSTOM_DUE_WINDOW_MS = 15 * 60 * 1000;

      let matchedTimer: CustomScheduledTimer | null = null;
      let matchedDate: Date | null = null;

      for (const timer of customTimers) {
        if (!timer.enabled) continue;
        if (timer.lastTriggeredDate === today) continue;
        if (!timer.timeHHMM || !timer.timeHHMM.includes(":")) continue;

        const [hh, mm] = timer.timeHHMM.split(":").map((n) => parseInt(n, 10));
        if (isNaN(hh) || isNaN(mm)) continue;

        const scheduled = new Date(
          `${today}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+05:30`
        );
        const diff = nowMs - scheduled.getTime();
        if (diff >= 0 && diff <= CUSTOM_DUE_WINDOW_MS) {
          matchedTimer = timer;
          matchedDate = scheduled;
          break;
        }
      }

      if (matchedTimer && matchedDate) {
        const updatedTimers = customTimers.map((t) =>
          t.id === matchedTimer!.id
            ? {
                ...t,
                lastTriggeredDate: today,
                enabled: t.repeatDaily ? t.enabled : false
              }
            : t
        );

        persistState(
          {
            ...currentState,
            settings: {
              ...currentState.settings,
              customTimers: updatedTimers
            }
          },
          true
        );

        const timeFormatted = formatTimeAMPM(matchedDate);
        const title =
          matchedTimer.mode === "buzz_3m"
            ? `⏰ ${matchedTimer.label}`
            : matchedTimer.mode === "buzz_30s"
            ? `⚡ ${matchedTimer.label}`
            : `🔔 ${matchedTimer.label}`;
        const body =
          matchedTimer.mode === "simple"
            ? `Scheduled reminder for ${timeFormatted}.`
            : `Scheduled timer (${timeFormatted}) — ${
                matchedTimer.mode === "buzz_3m" ? "3-min reset alarm" : "30-sec check-in"
              }.`;

        showBrowserNotification(title, {
          body,
          tag: `custom-timer-${matchedTimer.id}-${today}`,
          requireInteraction: matchedTimer.mode !== "simple"
        });

        if (matchedTimer.mode === "simple") {
          playAppleHapticChime();
        } else {
          const customSlot: DailyAlarmSlot = {
            id: "half1-check1",
            type: matchedTimer.mode === "buzz_3m" ? "reset" : "checkin",
            half: 1,
            label: matchedTimer.label,
            shortLabel: matchedTimer.label.slice(0, 10),
            title,
            body,
            scheduledAt: matchedDate,
            scheduledIso: matchedDate.toISOString(),
            scheduledTimeStr: timeFormatted,
            durationSeconds: matchedTimer.mode === "buzz_3m" ? 180 : 30,
            isDue: true,
            isPast: true
          };
          onTriggerAlarmRef.current?.(customSlot);
        }
        return;
      }

      // Check Scheduled Priorities that have an optional timer attached
      const priorities = currentState.settings?.scheduledPriorities || [];
      let matchedPriority: ScheduledPriority | null = null;
      let matchedPriorityDate: Date | null = null;

      for (const p of priorities) {
        if (!p.enabled) continue;
        if (today < p.startDate || today > p.endDate) continue;
        if (p.lastTriggeredDate === today) continue;
        if (!p.timerTimeHHMM || !p.timerTimeHHMM.includes(":")) continue;

        const [hh, mm] = p.timerTimeHHMM.split(":").map((n) => parseInt(n, 10));
        if (isNaN(hh) || isNaN(mm)) continue;

        const scheduled = new Date(
          `${today}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+05:30`
        );
        const diff = nowMs - scheduled.getTime();
        if (diff >= 0 && diff <= CUSTOM_DUE_WINDOW_MS) {
          matchedPriority = p;
          matchedPriorityDate = scheduled;
          break;
        }
      }

      if (!matchedPriority || !matchedPriorityDate) return;

      const updatedPriorities = priorities.map((p) =>
        p.id === matchedPriority!.id ? { ...p, lastTriggeredDate: today } : p
      );

      persistState(
        {
          ...currentState,
          settings: {
            ...currentState.settings,
            scheduledPriorities: updatedPriorities
          }
        },
        true
      );

      const pTimeFormatted = formatTimeAMPM(matchedPriorityDate);
      const pMode = matchedPriority.timerMode || "buzz_30s";
      const pTitle = `★ Priority: ${matchedPriority.title}`;
      const pBody = `Scheduled for ${pTimeFormatted} (${matchedPriority.startDate} → ${matchedPriority.endDate})`;

      showBrowserNotification(pTitle, {
        body: pBody,
        tag: `priority-timer-${matchedPriority.id}-${today}`,
        requireInteraction: pMode !== "simple"
      });

      if (pMode === "simple") {
        playAppleHapticChime();
      } else {
        onTriggerAlarmRef.current?.({
          id: "half1-check1",
          type: pMode === "buzz_3m" ? "reset" : "checkin",
          half: 1,
          label: matchedPriority.title,
          shortLabel: matchedPriority.title.slice(0, 10),
          title: pTitle,
          body: pBody,
          scheduledAt: matchedPriorityDate,
          scheduledIso: matchedPriorityDate.toISOString(),
          scheduledTimeStr: pTimeFormatted,
          durationSeconds: pMode === "buzz_3m" ? 180 : 30,
          isDue: true,
          isPast: true
        });
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkDailyAlarms();
      }
    };

    checkDailyAlarms();
    const interval = setInterval(checkDailyAlarms, 15000); // Check every 15s for prompt alarm firing
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [Boolean(state), persistState]);
}
