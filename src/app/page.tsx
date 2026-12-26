"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { ActiveAlarm, StudyState, DailyTrackingRecord, AppSettings, AlarmSlotId, WorkCheckinStatus, CustomMilestoneItem, AutomationConfig, UploadReminderKind } from "@/types/tracker";
import {
  getTodayDateString,
  createDefaultRecord,
  addDaysToDateStr
} from "@/lib/storage";

import { Header } from "@/components/Header";
import { LeftSidebar } from "@/components/LeftSidebar";
import { SettingsSheet } from "@/components/SettingsSheet";
import { MilestonesCard } from "@/components/MilestonesCard";
import { BottomBar } from "@/components/BottomBar";
import { ExamCalendarModal } from "@/components/ExamCalendarModal";
import { SleepTrackerModal } from "@/components/SleepTrackerModal";
import { AlarmOverlayModal } from "@/components/AlarmOverlayModal";
import { AutomationControlPanel } from "@/components/AutomationControlPanel";
import { createDefaultAutomationConfig } from "@/lib/automationEngine";
import { calculateDayHalves, calculateSixDailyAlarms, clearSleepFromRecord } from "@/lib/sleepSchedule";
import { dailySlotToActiveAlarm, mergeAlarmPreferences, UPLOAD_REMINDER_META } from "@/lib/alarmDefaults";
import { registerPushSubscription } from "@/lib/notifications";
import { useStudySync } from "@/hooks/useStudySync";
import { useReminderPolling } from "@/hooks/useReminderPolling";
import { useNativeAlarms } from "@/hooks/useNativeAlarms";

export default function Home() {
  const {
    state,
    isSyncing,
    isOnline,
    persistState,
    handleManualSync,
    handlePullSync
  } = useStudySync();

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<"calendar" | "push" | "details" | "tweaks" | undefined>(undefined);
  const [isDatesheetOpen, setIsDatesheetOpen] = useState(false);
  const [isSleepModalOpen, setIsSleepModalOpen] = useState(false);
  const [appMode, setAppMode] = useState<"todo" | "control">("todo");
  const [slideAnim, setSlideAnim] = useState<"left" | "right" | "">("");
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);

  // Swipe gesture tracking
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleOpenAppUpdate = useCallback(() => {
    setAppMode("todo");
    setSettingsInitialTab("tweaks");
    setIsSettingsOpen(true);
  }, []);

  const handleBackgroundAlarmTrigger = useCallback(
    (alarm: ActiveAlarm) => {
      const prefs = mergeAlarmPreferences(state?.settings?.alarmPreferences);
      if (prefs.phonePush?.pushOnlyMode) {
        // Push-Only Mode: suppress in-app modal/audio popups; alerts push directly to phone.
        return;
      }
      setActiveAlarm(alarm);
    },
    [state?.settings?.alarmPreferences]
  );

  const handleQuickWorkCheckin = useCallback(
    (status: "working" | "not_working", slotId?: string) => {
      if (!state) return;
      const today = getTodayDateString();
      const targetSlot = (slotId || "half1-check1") as AlarmSlotId;
      const currentRecord =
        state.dailyRecords[today] || createDefaultRecord(today, state.settings.startDate);
      const nextState: StudyState = {
        ...state,
        dailyRecords: {
          ...state.dailyRecords,
          [today]: {
            ...currentRecord,
            workCheckins: {
              ...(currentRecord.workCheckins || {}),
              [targetSlot]: {
                slotId: targetSlot,
                status,
                respondedAt: new Date().toISOString(),
              },
            },
            updatedAt: new Date().toISOString(),
          },
        },
      };
      persistState(nextState, true);
    },
    [state, persistState]
  );

  useReminderPolling(state, persistState, handleBackgroundAlarmTrigger);
  useNativeAlarms(state, setActiveAlarm, handleOpenAppUpdate, handleQuickWorkCheckin);

  const handleDismissAlarm = useCallback(() => {
    setActiveAlarm(null);
  }, []);

  const snoozeTimeoutRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (snoozeTimeoutRef.current) {
        window.clearTimeout(snoozeTimeoutRef.current);
      }
    };
  }, []);

  const handleSnoozeAlarm = useCallback(
    (alarm: ActiveAlarm) => {
      setActiveAlarm(null);
      if (snoozeTimeoutRef.current) {
        window.clearTimeout(snoozeTimeoutRef.current);
      }
      const mins = mergeAlarmPreferences(state?.settings?.alarmPreferences).snoozeMinutes || 5;
      snoozeTimeoutRef.current = window.setTimeout(() => {
        setActiveAlarm({ ...alarm, uid: `${alarm.uid}-snooze-${Date.now()}` });
      }, mins * 60 * 1000);
    },
    [state?.settings?.alarmPreferences]
  );

  const handleSaveQuickLog = useCallback(
    (updates: Partial<DailyTrackingRecord>, openPanel = false) => {
      if (!state) return;
      const today = getTodayDateString();
      const existing = state.dailyRecords[today] || createDefaultRecord(today, state.settings?.startDate);
      const nextRec: DailyTrackingRecord = {
        ...existing,
        ...updates,
        updatedAt: new Date().toISOString()
      };
      persistState(
        {
          ...state,
          dailyRecords: {
            ...state.dailyRecords,
            [today]: nextRec
          }
        },
        true
      );
      if (openPanel) {
        setAppMode("control");
      }
    },
    [state, persistState]
  );

  const handleAnswerCheckin = useCallback(
    (slotId: AlarmSlotId, status: WorkCheckinStatus) => {
      setActiveAlarm(null);
      if (!state) return;
      const today = getTodayDateString();
      const existing = state.dailyRecords[today] || createDefaultRecord(today, state.settings?.startDate);
      const nextRec: DailyTrackingRecord = {
        ...existing,
        workCheckins: {
          ...(existing.workCheckins || {}),
          [slotId]: {
            slotId,
            status,
            respondedAt: new Date().toISOString()
          }
        },
        updatedAt: new Date().toISOString()
      };
      persistState(
        {
          ...state,
          dailyRecords: {
            ...state.dailyRecords,
            [today]: nextRec
          }
        },
        true
      );
    },
    [state, persistState]
  );

  // Handle notification click deep-link (?alarm=<slotId>&kind=<kind>&uploadKind=<...>&action=<...>)
  useEffect(() => {
    if (!state || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const alarmId = params.get("alarm") as AlarmSlotId | null;
    const kind = params.get("kind");
    const uploadKindParam = (params.get("uploadKind") || "upload_today") as UploadReminderKind;
    const ruleId = params.get("ruleId");
    const action = params.get("action");
    if (!alarmId && !kind) return;

    const prefs = mergeAlarmPreferences(state.settings?.alarmPreferences);
    const today = getTodayDateString();
    const rec = state.dailyRecords[today] || createDefaultRecord(today, state.settings?.startDate);

    if (kind === "app_update") {
      setAppMode("todo");
      setSettingsInitialTab("tweaks");
      setIsSettingsOpen(true);
    } else if (kind === "upload_log") {
      if (action !== "dismiss") {
        const rule = ruleId ? prefs.uploadReminders.find((r) => r.id === ruleId) : undefined;
        const meta = UPLOAD_REMINDER_META[rule?.kind || uploadKindParam] || UPLOAD_REMINDER_META.upload_today;
        setActiveAlarm({
          kind: "upload_log",
          uid: `dl-upload-${rule?.id || uploadKindParam}-${Date.now()}`,
          category: "upload_log",
          title: rule?.label || meta.label,
          body: rule?.message || meta.defaultMessage,
          label: meta.badge,
          scheduledTimeStr: "Now",
          durationSeconds: prefs.categories.upload_log.durationSeconds,
          toneOverride: rule?.tone,
          speakText: rule?.speakText || meta.defaultSpoken,
          uploadKind: rule?.kind || uploadKindParam
        });
      }
    } else if (kind === "automation_error" || kind === "start_automation") {
      if (action === "open_panel") {
        setAppMode("control");
      } else if (action !== "dismiss") {
        setActiveAlarm({
          kind,
          uid: `dl-${kind}-${Date.now()}`,
          category: kind,
          title: kind === "automation_error" ? "Something Went Wrong" : "Need to Start Automation",
          body:
            kind === "automation_error"
              ? "Check Control Panel for failed posts or Chrome profile issues."
              : "Start your Chrome boxes or local runner so today's posts go out.",
          label: kind === "automation_error" ? "Error" : "Start",
          scheduledTimeStr: "Now",
          durationSeconds: prefs.categories[kind].durationSeconds
        });
      }
    } else if (alarmId) {
      const alarms = calculateSixDailyAlarms(rec.sleepStartTime, rec.sleepEndTime, today);
      const matched = alarms.find((a) => a.id === alarmId);

      if (action === "working" || action === "not_working") {
        handleAnswerCheckin(alarmId, action);
      } else if (action === "dismiss") {
        setActiveAlarm(null);
      } else if (matched) {
        setActiveAlarm(dailySlotToActiveAlarm(matched));
      }
    }

    // Clean query string without reloading
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, "", cleanUrl);
  }, [Boolean(state), handleAnswerCheckin]);

  const handleUpdateRecord = useCallback(
    (updates: Partial<DailyTrackingRecord>) => {
      if (!state) return;

      const existing = state.dailyRecords[selectedDate] || createDefaultRecord(selectedDate, state.settings?.startDate);
      const updatedRec: DailyTrackingRecord = {
        ...existing,
        ...updates,
        updatedAt: new Date().toISOString()
      };

      const nextState: StudyState = {
        ...state,
        dailyRecords: {
          ...state.dailyRecords,
          [selectedDate]: updatedRec
        }
      };

      persistState(nextState);
    },
    [state, selectedDate, persistState]
  );

  const handleUpdateSettings = useCallback(
    (updates: Partial<AppSettings>) => {
      if (!state) return;
      const nextState: StudyState = {
        ...state,
        settings: {
          ...state.settings,
          ...updates
        }
      };
      persistState(nextState, true);
    },
    [state, persistState]
  );

  const handleMoveTaskToToday = useCallback(
    (taskId: string, payload?: { title: string; subtitle?: string }) => {
      if (!state) return;
      const today = getTodayDateString();
      if (selectedDate >= today) return;

      const sourceRec = state.dailyRecords[selectedDate] || createDefaultRecord(selectedDate, state.settings?.startDate);
      const todayRec = state.dailyRecords[today] || createDefaultRecord(today, state.settings?.startDate);

      if (taskId.startsWith("custom:")) {
        const customId = taskId.slice("custom:".length);
        const taskToMove = (sourceRec.customMilestones || []).find((m) => m.id === customId);
        if (!taskToMove) return;

        const updatedSource: DailyTrackingRecord = {
          ...sourceRec,
          customMilestones: (sourceRec.customMilestones || []).filter((m) => m.id !== customId),
          ...(sourceRec.taskOrder
            ? { taskOrder: sourceRec.taskOrder.filter((k) => k !== taskId) }
            : {}),
          updatedAt: new Date().toISOString()
        };

        const movedItem: CustomMilestoneItem = {
          ...taskToMove,
          completed: false
        };
        const updatedToday: DailyTrackingRecord = {
          ...todayRec,
          customMilestones: [...(todayRec.customMilestones || []), movedItem],
          ...(todayRec.taskOrder
            ? { taskOrder: [...todayRec.taskOrder, `custom:${movedItem.id}`] }
            : {}),
          updatedAt: new Date().toISOString()
        };

        persistState(
          {
            ...state,
            dailyRecords: {
              ...state.dailyRecords,
              [selectedDate]: updatedSource,
              [today]: updatedToday
            }
          },
          true
        );
        return;
      }

      const movedList = sourceRec.movedToTodayTasks || [];
      if (movedList.includes(taskId)) return;

      const updatedSource: DailyTrackingRecord = {
        ...sourceRec,
        movedToTodayTasks: [...movedList, taskId],
        updatedAt: new Date().toISOString()
      };

      let updatedToday: DailyTrackingRecord = {
        ...todayRec,
        updatedAt: new Date().toISOString()
      };

      if (taskId === "exam-units") {
        const mergedUnits = Array.from(
          new Set([...(todayRec.examUnitsCompleted || []), ...(sourceRec.examUnitsCompleted || [])])
        ).sort((a, b) => a - b);
        updatedToday = {
          ...updatedToday,
          examUnitsCompleted: mergedUnits
        };
      } else if (payload?.title) {
        const newItem: CustomMilestoneItem = {
          id: `moved-${selectedDate}-${taskId}-${Date.now()}`,
          title: payload.title,
          subtitle: payload.subtitle,
          completed: false
        };
        updatedToday = {
          ...updatedToday,
          customMilestones: [...(todayRec.customMilestones || []), newItem],
          ...(todayRec.taskOrder
            ? { taskOrder: [...todayRec.taskOrder, `custom:${newItem.id}`] }
            : {})
        };
      }

      persistState(
        {
          ...state,
          dailyRecords: {
            ...state.dailyRecords,
            [selectedDate]: updatedSource,
            [today]: updatedToday
          }
        },
        true
      );
    },
    [state, selectedDate, persistState]
  );

  // 3. Sleep & Night Schedule handlers
  const handleStartSleep = useCallback(() => {
    if (!state) return;
    const nowIso = new Date().toISOString();
    const today = getTodayDateString();
    const existingRec = state.dailyRecords[today] || createDefaultRecord(today, state.settings?.startDate);
    const nextState: StudyState = {
      ...state,
      activeSleep: {
        isSleeping: true,
        startedAt: nowIso,
        forDate: today
      },
      dailyRecords: {
        ...state.dailyRecords,
        [today]: {
          ...existingRec,
          sleepStartTime: nowIso,
          updatedAt: nowIso
        }
      }
    };
    persistState(nextState, true);
  }, [state, persistState]);

  const handleStopSleepAndStartDay = useCallback(() => {
    if (!state) return;
    const now = new Date();
    const nowIso = now.toISOString();
    const today = getTodayDateString();
    const existingRec = state.dailyRecords[today] || createDefaultRecord(today, state.settings?.startDate);
    const startIso = state.activeSleep?.startedAt || existingRec.sleepStartTime;
    const calc = calculateDayHalves(startIso, nowIso, today);

    const nextRec: DailyTrackingRecord = {
      ...existingRec,
      sleepStartTime: startIso || calc.bedtimeStr,
      sleepEndTime: nowIso,
      sleepDurationMinutes: calc.sleepDurationMinutes,
      halfTime: calc.halfTimeStr,
      wakeRemindersSent: [],
      lastWakeReminderSentAt: undefined,
      wakeRemindersSentCount: 0,
      updatedAt: nowIso
    };

    const nextState: StudyState = {
      ...state,
      activeSleep: null,
      dailyRecords: {
        ...state.dailyRecords,
        [today]: nextRec
      }
    };
    persistState(nextState, true);
    setSelectedDate(today);

    // Auto-ensure device push subscription is synchronized
    if (state.settings?.syncPasscode) {
      registerPushSubscription(state.settings.syncPasscode).catch(() => {});
    }
  }, [state, persistState]);

  // Quick Wake Log: logs awake right now assuming 8h sleep -> 16h awake -> 8h halves
  const handleLogAwakeNow = useCallback(() => {
    if (!state) return;
    const wakeDate = new Date();
    const sleepMins = 8 * 60;
    const bedDate = new Date(wakeDate.getTime() - sleepMins * 60 * 1000);
    const today = getTodayDateString();
    const existingRec = state.dailyRecords[today] || createDefaultRecord(today, state.settings?.startDate);
    const calc = calculateDayHalves(bedDate.toISOString(), wakeDate.toISOString(), today);

    const nextRec: DailyTrackingRecord = {
      ...existingRec,
      sleepStartTime: bedDate.toISOString(),
      sleepEndTime: wakeDate.toISOString(),
      sleepDurationMinutes: sleepMins,
      halfTime: calc.halfTimeStr,
      wakeRemindersSent: [],
      lastWakeReminderSentAt: undefined,
      wakeRemindersSentCount: 0,
      updatedAt: wakeDate.toISOString()
    };

    const nextState: StudyState = {
      ...state,
      activeSleep: null,
      dailyRecords: {
        ...state.dailyRecords,
        [today]: nextRec
      }
    };
    persistState(nextState, true);
    setSelectedDate(today);

    if (state.settings?.syncPasscode) {
      registerPushSubscription(state.settings.syncPasscode).catch(() => {});
    }
  }, [state, persistState]);

  // Handler to delete/clear a sleep record for any date
  const handleDeleteSleepRecord = useCallback(
    (targetDate: string) => {
      if (!state) return;
      const existing = state.dailyRecords[targetDate];
      if (!existing) return;

      const cleared = clearSleepFromRecord(existing);
      let nextActiveSleep = state.activeSleep;
      if (state.activeSleep && state.activeSleep.forDate === targetDate) {
        nextActiveSleep = null;
      }

      const nextState: StudyState = {
        ...state,
        activeSleep: nextActiveSleep,
        dailyRecords: {
          ...state.dailyRecords,
          [targetDate]: cleared
        }
      };

      persistState(nextState, true);
    },
    [state, persistState]
  );

  // Handler to cancel an accidental active sleep session
  const handleCancelActiveSleep = useCallback(() => {
    if (!state) return;
    const nextState: StudyState = {
      ...state,
      activeSleep: null
    };
    persistState(nextState, true);
  }, [state, persistState]);

  // Handler to reset all tracking data to zero
  const handleResetAllToZero = () => {
    if (!state) return;
    const confirmReset = window.confirm("Reset all tracking data and milestone progress to zero?");
    if (!confirmReset) return;

    const today = getTodayDateString();
    const freshRecord = createDefaultRecord(today, state.settings?.startDate);
    const freshState: StudyState = {
      ...state,
      activeSleep: null,
      dailyRecords: {
        [today]: freshRecord
      }
    };
    persistState(freshState, true);
    setSelectedDate(today);
  };

  // Date navigation helpers (timezone-safe)
  const changeDateByDelta = (deltaDays: number) => {
    setSlideAnim(deltaDays > 0 ? "right" : "left");
    setTimeout(() => {
      const nextDateStr = addDaysToDateStr(selectedDate, deltaDays);
      setSelectedDate(nextDateStr);
      setSlideAnim("");
    }, 150);
  };

  const handleGoToNextDay = () => changeDateByDelta(1);
  const handleGoToPrevDay = () => changeDateByDelta(-1);
  const handleGoToToday = () => {
    const todayStr = getTodayDateString();
    setSelectedDate(todayStr);
  };

  // Keyboard navigation: Escape closes modals/drawers; Left/Right arrows switch days
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isSleepModalOpen) setIsSleepModalOpen(false);
        else if (isDatesheetOpen) setIsDatesheetOpen(false);
        else if (isSettingsOpen) setIsSettingsOpen(false);
        else if (isSidebarOpen) setIsSidebarOpen(false);
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === "ArrowLeft") {
        handleGoToPrevDay();
      } else if (e.key === "ArrowRight") {
        handleGoToNextDay();
      } else if (e.key === "t" || e.key === "T") {
        handleGoToToday();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedDate, isSleepModalOpen, isDatesheetOpen, isSettingsOpen, isSidebarOpen]);

  // Touch Swipe Gesture:
  // "right to left swipe goes in future, and left to right goes in past"
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;

    // Horizontal swipe threshold: at least 45px, and horizontal distance > vertical distance
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 45) {
      if (deltaX < 0) {
        // Swiping right to left (deltaX < 0) -> Future / Upcoming day
        handleGoToNextDay();
      } else {
        // Swiping left to right (deltaX > 0) -> Past / Previous day
        handleGoToPrevDay();
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center font-mono text-xs text-zinc-400">
        Loading...
      </div>
    );
  }

  const todayStr = getTodayDateString();
  const currentRecord = state.dailyRecords[selectedDate] || createDefaultRecord(selectedDate, state.settings?.startDate);
  const isSelectedToday = selectedDate === todayStr;

  const unreadAutomationAlerts = (state.automation?.alerts || []).filter((a) => !a.read);

  const handleUpdateAutomation = (updates: Partial<AutomationConfig>) => {
    const base = state.automation || createDefaultAutomationConfig();
    persistState(
      {
        ...state,
        automation: {
          ...base,
          ...updates,
          platforms: {
            ...base.platforms,
            ...(updates.platforms || {}),
          },
        },
      },
      true
    );
  };

  const todayRecordForAlarm =
    state.dailyRecords[todayStr] || createDefaultRecord(todayStr, state.settings?.startDate);
  const alarmPreferences = mergeAlarmPreferences(state.settings?.alarmPreferences);

  if (appMode === "control") {
    return (
      <>
        <AutomationControlPanel
          state={state}
          record={currentRecord}
          onBackToTodo={() => setAppMode("todo")}
          onUpdateAutomation={handleUpdateAutomation}
          onUpdateRecord={handleUpdateRecord}
          onSyncNow={handleManualSync}
          isSyncing={isSyncing}
          onOpenQuickLog={() =>
            setActiveAlarm({
              kind: "upload_log",
              uid: `manual-upload-${Date.now()}`,
              category: "upload_log",
              title: UPLOAD_REMINDER_META.upload_today.label,
              body: UPLOAD_REMINDER_META.upload_today.defaultMessage,
              label: "Quick Capture",
              scheduledTimeStr: "Now",
              durationSeconds: alarmPreferences.categories.upload_log.durationSeconds,
              uploadKind: "upload_today",
            })
          }
        />
        <AlarmOverlayModal
          alarm={activeAlarm}
          alarmPreferences={alarmPreferences}
          record={todayRecordForAlarm}
          onDismiss={handleDismissAlarm}
          onAnswerCheckin={handleAnswerCheckin}
          onSnooze={handleSnoozeAlarm}
          onSaveQuickLog={handleSaveQuickLog}
          onOpenControlPanel={() => setAppMode("control")}
        />
      </>
    );
  }

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="min-h-screen flex flex-col bg-[#fbfbfd] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-50 font-sans selection:bg-blue-100 dark:selection:bg-blue-900 pb-24 transition-colors"
    >
      {/* 1. Header with horizontal bars at top left & Datesheet shortcut */}
      <Header
        onOpenSidebar={() => setIsSidebarOpen(true)}
        onOpenDatesheet={() => setIsDatesheetOpen(true)}
        onOpenSleepTracker={() => setIsSleepModalOpen(true)}
        isSleeping={Boolean(state.activeSleep?.isSleeping)}
        isSyncing={isSyncing}
        isOnline={isOnline}
      />

      {/* 2. Left Sidebar Drawer (stacks weeks in ONE SINGLE COLUMN & holds Settings icon & Crescent Moon icon) */}
      <LeftSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        dailyRecords={state.dailyRecords}
        startDate={state.settings.startDate}
        todayDateStr={todayStr}
        appName={state.settings.appName || "Daily Pulse"}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenSleepTracker={() => setIsSleepModalOpen(true)}
        isSleeping={Boolean(state.activeSleep?.isSleeping)}
        record={currentRecord}
        activeSleep={state.activeSleep}
        onStartSleep={handleStartSleep}
        onStopSleepAndStartDay={handleStopSleepAndStartDay}
        onLogAwakeNow={handleLogAwakeNow}
        onCancelActiveSleep={handleCancelActiveSleep}
        onDeleteSleepRecord={handleDeleteSleepRecord}
        onResetAllData={handleResetAllToZero}
        onOpenDatesheet={() => setIsDatesheetOpen(true)}
      />

      {/* 3. Settings Sheet (Full details, consistency calendar & tweaks) */}
      <SettingsSheet
        isOpen={isSettingsOpen}
        onClose={() => {
          setIsSettingsOpen(false);
          setSettingsInitialTab(undefined);
        }}
        initialTab={settingsInitialTab}
        state={state}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onUpdateSettings={handleUpdateSettings}
        onUpdateRecord={handleUpdateRecord}
        onManualSync={handleManualSync}
        onPullSync={handlePullSync}
        isSyncing={isSyncing}
        onResetAllData={handleResetAllToZero}
        onStartSleep={handleStartSleep}
        onStopSleepAndStartDay={handleStopSleepAndStartDay}
        onTriggerAlarm={setActiveAlarm}
        onOpenControlPanel={() => setAppMode("control")}
      />

      {/* 4. Full Exam Datesheet & Calendar Modal */}
      <ExamCalendarModal
        isOpen={isDatesheetOpen}
        onClose={() => setIsDatesheetOpen(false)}
        currentDateStr={selectedDate}
      />

      {/* 4b. Night Schedule & Sleep Tracker Modal */}
      <SleepTrackerModal
        isOpen={isSleepModalOpen}
        onClose={() => setIsSleepModalOpen(false)}
        activeSleep={state.activeSleep}
        onStartSleep={handleStartSleep}
        onStopSleepAndStartDay={handleStopSleepAndStartDay}
        onLogAwakeNow={handleLogAwakeNow}
        record={currentRecord}
        onUpdateRecord={handleUpdateRecord}
        selectedDate={selectedDate}
        syncPasscode={state.settings.syncPasscode}
        dailyRecords={state.dailyRecords}
        onDeleteSleepRecord={handleDeleteSleepRecord}
        onCancelActiveSleep={handleCancelActiveSleep}
      />

      {/* 5. Main Content Area: Clean & Minimal */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-4 sm:py-5 space-y-4">
        {/* Automation Error Notification Strip — ONLY visible when an error needs attention */}
        {unreadAutomationAlerts.length > 0 && (
          <button
            type="button"
            onClick={() => setAppMode("control")}
            className="w-full text-left px-4 py-3 rounded-2xl border border-red-500/30 bg-red-500/[0.07] flex items-center justify-between gap-3 hover:bg-red-500/[0.11] transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold text-red-700 dark:text-red-300 truncate">
                {unreadAutomationAlerts.length} automation error
                {unreadAutomationAlerts.length > 1 ? "s" : ""} — {unreadAutomationAlerts[0].title}
              </p>
              <p className="text-[11px] text-red-600/90 dark:text-red-300/80 truncate">
                {unreadAutomationAlerts[0].message}
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-red-500 text-white shrink-0">
              Open
            </span>
          </button>
        )}

        {/* Swipe animation wrapper */}
        <div
          className={`transition-all duration-200 transform ${
            slideAnim === "right"
              ? "opacity-60 translate-x-3"
              : slideAnim === "left"
              ? "opacity-60 -translate-x-3"
              : "opacity-100 translate-x-0"
          }`}
        >
          {/* Today's Checklist & 1st/2nd Half Logs */}
          <MilestonesCard
            record={currentRecord}
            onUpdateRecord={handleUpdateRecord}
            defaultTaskOrder={state.settings.defaultTaskOrder}
            onUpdateDefaultTaskOrder={(order) => handleUpdateSettings({ defaultTaskOrder: order })}
            onMoveTaskToToday={handleMoveTaskToToday}
            scheduledPriorities={state.settings.scheduledPriorities}
            examDate={state.settings.examDate}
            examReminderTitle={state.settings.examReminderTitle || "Prepare for DSA midterm"}
            isSaving={isSyncing}
            todayDateStr={todayStr}
            onGoToPrevDay={handleGoToPrevDay}
            onGoToNextDay={handleGoToNextDay}
            onGoToToday={handleGoToToday}
            onOpenDatesheet={() => setIsDatesheetOpen(true)}
            onOpenSleepTracker={() => setIsSleepModalOpen(true)}
            isSleeping={Boolean(state.activeSleep?.isSleeping)}
            activeSleep={state.activeSleep}
            onStartSleep={handleStartSleep}
            onStopSleepAndStartDay={handleStopSleepAndStartDay}
            onCancelActiveSleep={handleCancelActiveSleep}
            onDeleteSleepRecord={handleDeleteSleepRecord}
          />
        </div>
      </main>

      {/* 5. Bottom Navigation Bar with Day switcher (Settings removed from bottom) */}
      <BottomBar
        selectedDate={selectedDate}
        isToday={isSelectedToday}
        onGoToPrevDay={handleGoToPrevDay}
        onGoToNextDay={handleGoToNextDay}
        onGoToToday={handleGoToToday}
      />
      {/* 6. Active Custom-Sound Alarm & Quick-Capture Overlay */}
      <AlarmOverlayModal
        alarm={activeAlarm}
        alarmPreferences={alarmPreferences}
        record={todayRecordForAlarm}
        onDismiss={handleDismissAlarm}
        onAnswerCheckin={handleAnswerCheckin}
        onSnooze={handleSnoozeAlarm}
        onSaveQuickLog={handleSaveQuickLog}
        onOpenControlPanel={() => setAppMode("control")}
      />
    </div>
  );
}
