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
import { calculateDayHalves } from "@/lib/sleepSchedule";
import { showBrowserNotification } from "@/lib/notifications";

export default function Home() {
  const [state, setState] = useState<StudyState | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDatesheetOpen, setIsDatesheetOpen] = useState(false);
  const [isSleepModalOpen, setIsSleepModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [slideAnim, setSlideAnim] = useState<"left" | "right" | "">("");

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

    // Register Service Worker for offline PWA & Web Push
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => console.log("SW registered"))
        .catch((err) => console.warn("SW registration error:", err));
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
  }, [state, persistState]);

  // Periodic check for First Half notification
  useEffect(() => {
    if (!state) return;
    const checkMiddayHalf = () => {
      const today = getTodayDateString();
      const rec = state.dailyRecords[today];
      if (!rec || rec.firstHalfNotified) return;

      const calc = calculateDayHalves(rec.sleepStartTime, rec.sleepEndTime, today);
      if (calc.isPastHalfTime && !(rec.firstHalfLog || rec.syllabusNotes)) {
        showBrowserNotification("📝 Daily Midday Check-in", {
          body: "Time for your midday review! Tap to log your accomplishments.",
          tag: "midday-reminder"
        });
        handleUpdateRecord({ firstHalfNotified: true });
      }
    };

    checkMiddayHalf();
    const interval = setInterval(checkMiddayHalf, 60000);
    return () => clearInterval(interval);
  }, [state, handleUpdateRecord]);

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

  // Keyboard navigation: Left Arrow = back day, Right Arrow = upcoming day
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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
  }, [selectedDate]);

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
      />

      {/* 5. Main Content Area: Clean & Minimal */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-4 sm:py-5 space-y-4">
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
