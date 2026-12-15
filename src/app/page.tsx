"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { StudyState, DailyTrackingRecord, AppSettings } from "@/types/tracker";
import {
  loadSavedState,
  saveStateLocally,
  syncStateToBackend,
  fetchStateFromBackend,
  getTodayDateString,
  createDefaultRecord,
  addDaysToDateStr
} from "@/lib/storage";

import { Header } from "@/components/Header";
import { LeftSidebar } from "@/components/LeftSidebar";
import { SettingsSheet } from "@/components/SettingsSheet";
import { TopReminder } from "@/components/TopReminder";
import { MilestonesCard } from "@/components/MilestonesCard";
import { BottomBar } from "@/components/BottomBar";
import { ExamCalendarModal } from "@/components/ExamCalendarModal";
import { SleepTrackerModal } from "@/components/SleepTrackerModal";
import { calculateDayHalves, clearSleepFromRecord, getWake4HourStatus } from "@/lib/sleepSchedule";
import {
  showBrowserNotification,
  registerPushSubscription,
  getPushSupportInfo,
  playAppleHapticChime,
  prefetchServerVapidKey,
  syncPasscodeToServiceWorker,
  registerPeriodicBackgroundSync
} from "@/lib/notifications";
import { getMandatorySlotNotification, MandatoryPushSlot } from "@/data/pushNotificationsPlan";
import { Bell, Check, X } from "lucide-react";

export default function Home() {
  const [state, setState] = useState<StudyState | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDatesheetOpen, setIsDatesheetOpen] = useState(false);
  const [isSleepModalOpen, setIsSleepModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [slideAnim, setSlideAnim] = useState<"left" | "right" | "">("");
  const [showPushBanner, setShowPushBanner] = useState<boolean>(false);

  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Swipe gesture tracking
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // 1. Initial State & Service Worker setup
  useEffect(() => {
    const loaded = loadSavedState();
    setState(loaded);

    // Apply theme
    const theme = loaded.settings?.theme || "light";
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else if (theme === "light") {
      root.classList.remove("dark");
    } else {
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    }

    // Register Service Worker for offline PWA, Web Push & Periodic Background Sync
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          reg.update().catch(() => {});
          syncPasscodeToServiceWorker(loaded.settings?.syncPasscode || "TRACKER-2026");
          if (Notification.permission === "granted") {
            registerPeriodicBackgroundSync(reg).catch(() => {});
          }
        })
        .catch((err) => console.warn("SW registration error:", err));
    }

    // Auto-check push subscription & prefetch server VAPID key
    if (typeof window !== "undefined") {
      prefetchServerVapidKey().catch(() => {});
      const support = getPushSupportInfo();
      if (support.permission === "granted") {
        registerPushSubscription(loaded.settings?.syncPasscode || "TRACKER-2026").catch(() => {});
      } else if (support.supported && support.permission === "default") {
        setShowPushBanner(true);
      }
    }
  }, []);

  // 2. State persistence (Optimistic local-first + debounced cloud sync)
  const persistState = useCallback(
    (newState: StudyState, immediateCloudSync = false) => {
      setState(newState);
      saveStateLocally(newState);

      if (newState.settings?.syncPasscode) {
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
        const delay = immediateCloudSync ? 0 : 2000;
        syncTimeoutRef.current = setTimeout(async () => {
          setIsSyncing(true);
          await syncStateToBackend(newState, newState.settings.syncPasscode);
          setIsSyncing(false);
        }, delay);
      }
    },
    []
  );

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

  const handleManualSync = async () => {
    if (!state) return;
    setIsSyncing(true);
    await syncStateToBackend(state, state.settings.syncPasscode);
    setIsSyncing(false);
  };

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

  // Handler to enable phone notifications in 1 tap
  const handleEnablePhoneNotifications = async () => {
    playAppleHapticChime();
    const passcode = state?.settings?.syncPasscode || "TRACKER-2026";
    const res = await registerPushSubscription(passcode);
    if (res.success) {
      setShowPushBanner(false);
      showBrowserNotification("⚡ Check me Notifications Enabled", {
        body: "Independent push alerts active! Reminders at 7 AM, 12:30 PM, 5:30 PM, 9 PM + wake calculator even when closed.",
        tag: "phone-alerts-active"
      });
    }
  };

  // Keep a ref to latest state & persistState so background interval/visibility listeners don't churn
  const latestStateRef = useRef<StudyState | null>(null);
  latestStateRef.current = state;

  // Periodic check for Mandatory Times (7 AM, 12:30 PM, 5:30 PM, 9 PM) & 4-Hour Post-Wake reminders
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

      // 1. Mandatory 4 Fixed Times (7:00 AM, 12:30 PM, 5:30 PM, 9:00 PM)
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

      // 2. Check midday half-day notification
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

      // 3. Dynamic 4-hour post-wake calculator while awake ("on it calculato")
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
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "ArrowLeft") {
        handleGoToPrevDay();
      } else if (e.key === "ArrowRight") {
        handleGoToNextDay();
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
        onResetAllData={handleResetAllToZero}
        onOpenDatesheet={() => setIsDatesheetOpen(true)}
      />

      {/* 3. Settings Sheet (Full details, consistency calendar & tweaks) */}
      <SettingsSheet
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        state={state}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onUpdateSettings={handleUpdateSettings}
        onUpdateRecord={handleUpdateRecord}
        onManualSync={handleManualSync}
        onPullSync={async (passcode) => {
          setIsSyncing(true);
          const res = await fetchStateFromBackend(passcode);
          setIsSyncing(false);
          if (res.success && res.state) {
            persistState(res.state, false);
            return true;
          }
          return false;
        }}
        isSyncing={isSyncing}
        onResetAllData={handleResetAllToZero}
        onStartSleep={handleStartSleep}
        onStopSleepAndStartDay={handleStopSleepAndStartDay}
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
        {/* Quick Phone Push Notification Activation Banner (1-tap setup) */}
        {showPushBanner && (
          <div className="apple-card p-3.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                  Enable Independent Push Notifications
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Mandatory alerts at 7 AM, 12:30 PM, 5:30 PM, 9 PM + wake calculator.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={handleEnablePhoneNotifications}
                className="min-h-[44px] px-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] shadow-sm active:scale-[0.97]"
              >
                Enable
              </button>
              <button
                type="button"
                onClick={() => setShowPushBanner(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
                aria-label="Dismiss notification banner"
                title="Dismiss banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Topmost Daily Reminder (Cuttable, reminds every day) */}
        <TopReminder
          examDate={state.settings.examDate}
          reminderTitle={state.settings.examReminderTitle || "Prepare for DSA midterm"}
          isDismissed={Boolean(currentRecord.dismissedExamReminder)}
          onDismiss={() => handleUpdateRecord({ dismissedExamReminder: true })}
          dateStr={selectedDate}
          onOpenDatesheet={() => setIsDatesheetOpen(true)}
        />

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
          {/* Today's / Upcoming Milestones Card */}
          <MilestonesCard
            record={currentRecord}
            onUpdateRecord={handleUpdateRecord}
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
    </div>
  );
}
