"use client";

import { useEffect, useRef } from "react";
import { StudyState, DailyTrackingRecord } from "@/types/tracker";
import { createDefaultRecord, getTodayDateString } from "@/lib/storage";
import { calculateDayHalves, getWake4HourStatus } from "@/lib/sleepSchedule";
import { showBrowserNotification, playAppleHapticChime } from "@/lib/notifications";
import { getMandatorySlotNotification, MandatoryPushSlot } from "@/data/pushNotificationsPlan";

export function useReminderPolling(
  state: StudyState | null,
  persistState: (newState: StudyState, immediateCloudSync?: boolean) => void
) {
  const latestStateRef = useRef<StudyState | null>(null);
  latestStateRef.current = state;

  useEffect(() => {
    if (!state) return;

    const checkWakeAndMidday = () => {
      const currentState = latestStateRef.current;
      if (!currentState) return;

      const today = getTodayDateString();
      const rec = currentState.dailyRecords[today] || createDefaultRecord(today, currentState.settings?.startDate);

      const now = new Date();
      const currentH = now.getHours();
      const currentM = now.getMinutes();
      const mandatorySent = rec.mandatoryRemindersSent || [];

      let matchedSlot: MandatoryPushSlot | null = null;
      if (currentH === 7 || (currentH === 6 && currentM >= 45) || (currentH === 8 && currentM <= 15)) {
        matchedSlot = "7am";
      } else if ((currentH === 12 && currentM >= 15) || (currentH === 13 && currentM <= 15)) {
        matchedSlot = "1230pm";
      } else if ((currentH === 17 && currentM >= 15) || (currentH === 18 && currentM <= 15)) {
        matchedSlot = "530pm";
      } else if ((currentH === 20 && currentM >= 45) || (currentH === 21 && currentM <= 45)) {
        matchedSlot = "9pm";
      }

      const recordUpdates: Partial<DailyTrackingRecord> = {};

      if (matchedSlot && !mandatorySent.includes(matchedSlot)) {
        const notif = getMandatorySlotNotification(today, matchedSlot, rec);
        showBrowserNotification(notif.title, {
          body: notif.body,
          tag: notif.tag
        });
        playAppleHapticChime();
        recordUpdates.mandatoryRemindersSent = [...mandatorySent, matchedSlot];
      }

      if (!rec.firstHalfNotified) {
        const calc = calculateDayHalves(rec.sleepStartTime, rec.sleepEndTime, today);
        if (calc.isPastHalfTime && !(rec.firstHalfLog || rec.syllabusNotes)) {
          showBrowserNotification("📝 Daily Midday Check-in", {
            body: "Time for your midday review! Tap to log your accomplishments.",
            tag: "midday-reminder"
          });
          recordUpdates.firstHalfNotified = true;
        }
      }

      if (!currentState.activeSleep?.isSleeping) {
        const wakeStatus = getWake4HourStatus(rec, new Date());
        if (wakeStatus.isDue) {
          const hour = wakeStatus.currentMilestoneHour;
          showBrowserNotification(`⏰ ${hour}h Wake Reminder`, {
            body: `You've been awake for ${hour} hours! Tap to review your pending daily goals.`,
            tag: `wake-alert-${hour}`
          });
          playAppleHapticChime();

          recordUpdates.wakeRemindersSent = Array.from(new Set([...(rec.wakeRemindersSent || []), hour]));
          recordUpdates.lastWakeReminderSentAt = new Date().toISOString();
          recordUpdates.wakeRemindersSentCount = (rec.wakeRemindersSentCount || 0) + 1;
        }
      }

      if (Object.keys(recordUpdates).length > 0) {
        const nextRec: DailyTrackingRecord = {
          ...rec,
          ...recordUpdates,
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
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkWakeAndMidday();
      }
    };

    checkWakeAndMidday();
    const interval = setInterval(checkWakeAndMidday, 60000);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [Boolean(state), persistState]);
}
