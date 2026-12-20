"use client";

import { useEffect, useRef } from "react";
import {
  ActiveAlarm,
  ChromeProfileInfo,
  CustomScheduledTimer,
  DailyTrackingRecord,
  ScheduledPriority,
  StudyState,
  UploadReminderRule,
} from "@/types/tracker";
import { createDefaultRecord, getTodayDateString } from "@/lib/storage";
import { calculateSixDailyAlarms, formatTimeAMPM } from "@/lib/sleepSchedule";
import { playAppleHapticChime, showBrowserNotification } from "@/lib/notifications";
import {
  dailySlotToActiveAlarm,
  isDayAllowed,
  mergeAlarmPreferences,
  UPLOAD_REMINDER_META,
} from "@/lib/alarmDefaults";
import { isNativeApp } from "@/lib/nativeApp";

function parseTodayIST(today: string, timeHHMM: string): Date | null {
  if (!timeHHMM || !timeHHMM.includes(":")) return null;
  const [hh, mm] = timeHHMM.split(":").map((n) => parseInt(n, 10));
  if (isNaN(hh) || isNaN(mm)) return null;
  const d = new Date(
    `${today}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+05:30`
  );
  return isNaN(d.getTime()) ? null : d;
}

export function useReminderPolling(
  state: StudyState | null,
  persistState: (newState: StudyState, immediateCloudSync?: boolean) => void,
  onTriggerAlarm?: (alarm: ActiveAlarm) => void
) {
  const latestStateRef = useRef<StudyState | null>(null);
  latestStateRef.current = state;

  const onTriggerAlarmRef = useRef(onTriggerAlarm);
  onTriggerAlarmRef.current = onTriggerAlarm;

  const profilePollDisabledRef = useRef(false);
  const lastProfilePollAtRef = useRef(0);
  const seenProfileAlertsRef = useRef<Set<string>>(new Set());
  const seenAlertIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!state) return;

    const checkLocalAutomationHealth = async (currentState: StudyState, today: string) => {
      if (isNativeApp() || profilePollDisabledRef.current) return;
      const prefs = mergeAlarmPreferences(currentState.settings?.alarmPreferences);
      if (!prefs.automationAlerts.enabled) return;
      if (!prefs.automationAlerts.alertOnNeedsHuman && !prefs.automationAlerts.alertOnNeedsStart) {
        return;
      }

      const nowMs = Date.now();
      if (nowMs - lastProfilePollAtRef.current < 60000) return;
      lastProfilePollAtRef.current = nowMs;

      try {
        const res = await fetch("/api/profiles", { cache: "no-store" });
        if (res.status === 403 || res.status === 404) {
          profilePollDisabledRef.current = true;
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { profiles?: ChromeProfileInfo[] };
        const profiles = Array.isArray(data?.profiles) ? data.profiles : [];
        if (profiles.length === 0) return;

        // 1. Profile needs human login/verification or errored
        if (prefs.automationAlerts.alertOnNeedsHuman && prefs.categories.automation_error.enabled) {
          const troubled = profiles.find(
            (p) => p.status === "needs_human" || p.status === "error"
          );
          if (troubled) {
            const key = `${troubled.id}:${troubled.status}:${today}`;
            if (!seenProfileAlertsRef.current.has(key)) {
              seenProfileAlertsRef.current.add(key);
              const title =
                troubled.status === "needs_human"
                  ? `${troubled.label} Needs Attention`
                  : `${troubled.label} Profile Error`;
              const body =
                troubled.statusMessage ||
                "Open Control Panel to check this Chrome box (login, CAPTCHA, or restart).";

              showBrowserNotification(title, {
                body,
                tag: `profile-alert-${troubled.id}-${today}`,
                requireInteraction: true,
              });

              onTriggerAlarmRef.current?.({
                kind: "automation_error",
                uid: `profile-${key}`,
                category: "automation_error",
                title,
                body,
                label: troubled.status === "needs_human" ? "Needs You" : "Error",
                scheduledTimeStr: formatTimeAMPM(new Date()),
                durationSeconds: prefs.categories.automation_error.durationSeconds,
              });
              return;
            }
          }
        }

        // 2. Daily check if automation is enabled but every profile is stopped
        if (
          prefs.automationAlerts.alertOnNeedsStart &&
          prefs.categories.start_automation.enabled &&
          currentState.automation?.enabled !== false &&
          prefs.automationAlerts.lastStartCheckDate !== today &&
          prefs.automationAlerts.dailyStartCheckTimeHHMM
        ) {
          const checkAt = parseTodayIST(today, prefs.automationAlerts.dailyStartCheckTimeHHMM);
          const diff = checkAt ? nowMs - checkAt.getTime() : -1;
          const allStopped = profiles.every((p) => p.status === "stopped");
          if (allStopped && diff >= 0 && diff <= 30 * 60 * 1000) {
            const updatedPrefs = {
              ...prefs,
              automationAlerts: {
                ...prefs.automationAlerts,
                lastStartCheckDate: today,
              },
            };
            persistState(
              {
                ...currentState,
                settings: {
                  ...currentState.settings,
                  alarmPreferences: updatedPrefs,
                },
              },
              true
            );

            const title = "Need to Start Automation";
            const body =
              "All Chrome automation boxes are stopped. Start them in Control Panel so today's posts run smoothly.";
            showBrowserNotification(title, {
              body,
              tag: `auto-start-${today}`,
              requireInteraction: true,
            });
            onTriggerAlarmRef.current?.({
              kind: "start_automation",
              uid: `auto-start-${today}`,
              category: "start_automation",
              title,
              body,
              label: "Start Auto",
              scheduledTimeStr: formatTimeAMPM(new Date()),
              durationSeconds: prefs.categories.start_automation.durationSeconds,
            });
          }
        }
      } catch {
        // Offline or static hosting — ignore silently
      }
    };

    const checkDailyAlarms = () => {
      const currentState = latestStateRef.current;
      if (!currentState) return;

      const prefs = mergeAlarmPreferences(currentState.settings?.alarmPreferences);
      const today = getTodayDateString();
      const now = new Date();
      const nowMs = now.getTime();
      const isSleeping = Boolean(currentState.activeSleep?.isSleeping);

      const rec =
        currentState.dailyRecords[today] ||
        createDefaultRecord(today, currentState.settings?.startDate);

      // 0. Always check newly arrived Automation Errors (even when quiet, unless category disabled)
      if (
        prefs.automationAlerts.enabled &&
        prefs.automationAlerts.alertOnErrors &&
        prefs.categories.automation_error.enabled &&
        !(isSleeping && prefs.quietDuringSleep)
      ) {
        const persistedAlerted = new Set(prefs.automationAlerts.alertedIds || []);
        const unreadAlerts = (currentState.automation?.alerts || []).filter(
          (a) =>
            !a.read &&
            !persistedAlerted.has(a.id) &&
            !seenAlertIdsRef.current.has(a.id)
        );
        if (unreadAlerts.length > 0) {
          const newest = unreadAlerts[0];
          seenAlertIdsRef.current.add(newest.id);
          const nextAlertedIds = [
            ...(prefs.automationAlerts.alertedIds || []),
            newest.id,
          ].slice(-100);
          persistState(
            {
              ...currentState,
              settings: {
                ...currentState.settings,
                alarmPreferences: {
                  ...prefs,
                  automationAlerts: {
                    ...prefs.automationAlerts,
                    alertedIds: nextAlertedIds,
                  },
                },
              },
            },
            true
          );

          const title = `Something Went Wrong: ${newest.title}`;
          const body = newest.message || "Open Control Panel to fix this automation error.";
          showBrowserNotification(title, {
            body,
            tag: `automation-error-${newest.id}`,
            requireInteraction: true,
          });
          onTriggerAlarmRef.current?.({
            kind: "automation_error",
            uid: `auto-err-${newest.id}`,
            alertId: newest.id,
            category: "automation_error",
            title,
            body,
            label: newest.platform.toUpperCase(),
            scheduledTimeStr: formatTimeAMPM(now),
            durationSeconds: prefs.categories.automation_error.durationSeconds,
          });
          return;
        }
      }

      // Skip routine alarms while sleeping if quietDuringSleep is enabled
      if (isSleeping && prefs.quietDuringSleep) return;

      // 1. Check the 6 daily sleep-derived alarms
      if (prefs.categories.daily.enabled) {
        const triggered = rec.alarmsTriggeredToday || [];
        const alarms = calculateSixDailyAlarms(
          rec.sleepStartTime,
          rec.sleepEndTime,
          today,
          now
        );
        const dueAlarm = alarms.find(
          (slot) => slot.isDue && !triggered.includes(slot.id)
        );

        if (dueAlarm) {
          const nextRec: DailyTrackingRecord = {
            ...rec,
            alarmsTriggeredToday: [...triggered, dueAlarm.id],
            updatedAt: new Date().toISOString(),
          };

          persistState(
            {
              ...currentState,
              dailyRecords: {
                ...currentState.dailyRecords,
                [today]: nextRec,
              },
            },
            true
          );

          showBrowserNotification(dueAlarm.title, {
            body: dueAlarm.body,
            tag: `alarm-${dueAlarm.id}-${today}`,
            requireInteraction: true,
          });

          onTriggerAlarmRef.current?.(dailySlotToActiveAlarm(dueAlarm));
          return;
        }
      }

      // 2. Check Upload Today / 1st Log / 2nd Log / What's in Mind reminder rules
      const DUE_WINDOW_MS = 15 * 60 * 1000;
      if (prefs.categories.upload_log.enabled) {
        const alreadyTriggered = rec.uploadRemindersTriggeredToday || [];
        let matchedRule: UploadReminderRule | null = null;
        let matchedRuleDate: Date | null = null;

        for (const rule of prefs.uploadReminders) {
          if (!rule.enabled) continue;
          if (rule.lastTriggeredDate === today) continue;
          if (alreadyTriggered.includes(rule.id)) continue;
          if (!isDayAllowed(rule.daysOfWeek, now)) continue;
          const scheduled = parseTodayIST(today, rule.timeHHMM);
          if (!scheduled) continue;
          const diff = nowMs - scheduled.getTime();
          if (diff >= 0 && diff <= DUE_WINDOW_MS) {
            matchedRule = rule;
            matchedRuleDate = scheduled;
            break;
          }
        }

        if (matchedRule && matchedRuleDate) {
          const meta = UPLOAD_REMINDER_META[matchedRule.kind];
          const updatedRules = prefs.uploadReminders.map((r) =>
            r.id === matchedRule!.id ? { ...r, lastTriggeredDate: today } : r
          );
          const nextRec: DailyTrackingRecord = {
            ...rec,
            uploadRemindersTriggeredToday: [...alreadyTriggered, matchedRule.id],
            updatedAt: new Date().toISOString(),
          };

          persistState(
            {
              ...currentState,
              settings: {
                ...currentState.settings,
                alarmPreferences: {
                  ...prefs,
                  uploadReminders: updatedRules,
                },
              },
              dailyRecords: {
                ...currentState.dailyRecords,
                [today]: nextRec,
              },
            },
            true
          );

          const timeFormatted = formatTimeAMPM(matchedRuleDate);
          const title = matchedRule.label || meta.label;
          const body = matchedRule.message || meta.defaultMessage;

          showBrowserNotification(title, {
            body,
            tag: `upload-log-${matchedRule.id}-${today}`,
            requireInteraction: true,
          });

          onTriggerAlarmRef.current?.({
            kind: "upload_log",
            uid: `upload-${matchedRule.id}-${today}`,
            category: "upload_log",
            title,
            body,
            label: meta.badge,
            scheduledTimeStr: timeFormatted,
            durationSeconds: prefs.categories.upload_log.durationSeconds,
            toneOverride: matchedRule.tone,
            speakText: matchedRule.speakText || meta.defaultSpoken,
            uploadKind: matchedRule.kind,
          });
          return;
        }
      }

      // 3. Check user's custom scheduled timers from Settings
      if (prefs.categories.custom.enabled) {
        const customTimers = currentState.settings?.customTimers || [];
        let matchedTimer: CustomScheduledTimer | null = null;
        let matchedDate: Date | null = null;

        for (const timer of customTimers) {
          if (!timer.enabled) continue;
          if (timer.lastTriggeredDate === today) continue;
          if (!isDayAllowed(timer.daysOfWeek, now)) continue;
          const scheduled = parseTodayIST(today, timer.timeHHMM);
          if (!scheduled) continue;
          const diff = nowMs - scheduled.getTime();
          if (diff >= 0 && diff <= DUE_WINDOW_MS) {
            matchedTimer = timer;
            matchedDate = scheduled;
            break;
          }
        }

        if (matchedTimer && matchedDate) {
          const isRepeating =
            matchedTimer.repeatDaily ||
            Boolean(matchedTimer.daysOfWeek && matchedTimer.daysOfWeek.length > 0);
          const updatedTimers = customTimers.map((t) =>
            t.id === matchedTimer!.id
              ? {
                  ...t,
                  lastTriggeredDate: today,
                  enabled: isRepeating ? t.enabled : false,
                }
              : t
          );

          persistState(
            {
              ...currentState,
              settings: {
                ...currentState.settings,
                customTimers: updatedTimers,
              },
            },
            true
          );

          const timeFormatted = formatTimeAMPM(matchedDate);
          const title = matchedTimer.label || "Scheduled Timer";
          const body =
            matchedTimer.speakText ||
            (matchedTimer.mode === "simple"
              ? `Scheduled reminder for ${timeFormatted}.`
              : `Scheduled timer (${timeFormatted}) — ${
                  matchedTimer.mode === "buzz_3m" ? "3-min reset alarm" : "30-sec check-in"
                }.`);

          showBrowserNotification(title, {
            body,
            tag: `custom-timer-${matchedTimer.id}-${today}`,
            requireInteraction: matchedTimer.mode !== "simple",
          });

          if (matchedTimer.mode === "simple" && !matchedTimer.speakText) {
            playAppleHapticChime();
          } else {
            onTriggerAlarmRef.current?.({
              kind: "custom",
              uid: `custom-${matchedTimer.id}-${today}`,
              customTimerId: matchedTimer.id,
              category: "custom",
              title,
              body,
              label: matchedTimer.label,
              scheduledTimeStr: timeFormatted,
              durationSeconds:
                matchedTimer.durationSeconds ||
                (matchedTimer.mode === "buzz_3m"
                  ? 180
                  : matchedTimer.mode === "buzz_30s"
                  ? 30
                  : prefs.categories.custom.durationSeconds),
              toneOverride: matchedTimer.tone,
              speakText: matchedTimer.speakText,
            });
          }
          return;
        }

        // 4. Check Scheduled Priorities that have an optional timer attached
        const priorities = currentState.settings?.scheduledPriorities || [];
        let matchedPriority: ScheduledPriority | null = null;
        let matchedPriorityDate: Date | null = null;

        for (const p of priorities) {
          if (!p.enabled) continue;
          if (today < p.startDate || today > p.endDate) continue;
          if (p.lastTriggeredDate === today) continue;
          if (!p.timerTimeHHMM) continue;
          const scheduled = parseTodayIST(today, p.timerTimeHHMM);
          if (!scheduled) continue;
          const diff = nowMs - scheduled.getTime();
          if (diff >= 0 && diff <= DUE_WINDOW_MS) {
            matchedPriority = p;
            matchedPriorityDate = scheduled;
            break;
          }
        }

        if (matchedPriority && matchedPriorityDate) {
          const updatedPriorities = priorities.map((p) =>
            p.id === matchedPriority!.id ? { ...p, lastTriggeredDate: today } : p
          );

          persistState(
            {
              ...currentState,
              settings: {
                ...currentState.settings,
                scheduledPriorities: updatedPriorities,
              },
            },
            true
          );

          const pTimeFormatted = formatTimeAMPM(matchedPriorityDate);
          const pMode = matchedPriority.timerMode || "buzz_30s";
          const pTitle = `Priority: ${matchedPriority.title}`;
          const pBody = `Scheduled for ${pTimeFormatted} (${matchedPriority.startDate} → ${matchedPriority.endDate})`;

          showBrowserNotification(pTitle, {
            body: pBody,
            tag: `priority-timer-${matchedPriority.id}-${today}`,
            requireInteraction: pMode !== "simple",
          });

          if (pMode === "simple") {
            playAppleHapticChime();
          } else {
            onTriggerAlarmRef.current?.({
              kind: "priority",
              uid: `priority-${matchedPriority.id}-${today}`,
              priorityId: matchedPriority.id,
              category: "custom",
              title: pTitle,
              body: pBody,
              label: matchedPriority.title,
              scheduledTimeStr: pTimeFormatted,
              durationSeconds:
                pMode === "buzz_3m" ? 180 : pMode === "buzz_30s" ? 30 : 20,
            });
          }
          return;
        }
      }

      // 5. Periodic gentle local Chrome profile health & start-automation check
      checkLocalAutomationHealth(currentState, today).catch(() => {});
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkDailyAlarms();
      }
    };

    checkDailyAlarms();
    const interval = setInterval(checkDailyAlarms, 15000);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [Boolean(state), persistState]);
}
