"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  StudyState,
  DailyTrackingRecord,
  DailyScoreBreakdown,
  WeeklyScoreSummary
} from "@/types/tracker";
import {
  loadSavedState,
  saveStateLocally,
  syncStateToCloud,
  fetchStateFromCloud,
  getTodayDateString
} from "@/lib/storage";
import {
  calculateDailyScore,
  calculateWeeklySummary,
  isBeforeDec1
} from "@/lib/scoring";
import {
  getPendingItemsDescription,
  triggerBrowserNotification,
  playReminderChime
} from "@/lib/notifications";

import { Header } from "@/components/Header";
import { SidebarWeekly } from "@/components/SidebarWeekly";
import { ExamCountdownBanner } from "@/components/ExamCountdownBanner";
import { ScoreDashboard } from "@/components/ScoreDashboard";
import { SittingFocusTracker } from "@/components/SittingFocusTracker";
import { ParallelStudiesView } from "@/components/ParallelStudiesView";
import { GymAndWaterTracker } from "@/components/GymAndWaterTracker";
import { WeeklyScheduleBottom } from "@/components/WeeklyScheduleBottom";
import { SyncModal } from "@/components/SyncModal";
import { ReminderModal } from "@/components/ReminderModal";

export default function Home() {
  const [state, setState] = useState<StudyState | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Initialize state from LocalStorage & register Service Worker
  useEffect(() => {
    const loaded = loadSavedState();
    setState(loaded);

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlSyncCode = params.get("sync");
      if (urlSyncCode && urlSyncCode.trim()) {
        const cleanCode = urlSyncCode.trim().toUpperCase();
        setIsSyncing(true);
        fetchStateFromCloud(cleanCode).then((res) => {
          setIsSyncing(false);
          if (res.success && res.state) {
            setState(res.state);
            saveStateLocally(res.state);
            window.history.replaceState({}, document.title, window.location.pathname);
          } else {
            const updated = { ...loaded, syncCode: cleanCode };
            setState(updated);
            saveStateLocally(updated);
          }
        });
      }

      if ("serviceWorker" in navigator) {
        navigator.serviceWorker
          .register("/sw.js")
          .then(() => console.log("SW registered"))
          .catch((err) => console.warn("SW error:", err));
      }
    }
  }, []);

  // 2. Debounced auto-sync to cloud
  const persistState = useCallback(
    (newState: StudyState, immediateCloudSync = false) => {
      setState(newState);
      saveStateLocally(newState);

      if (newState.syncCode) {
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
        const delay = immediateCloudSync ? 0 : 1500;
        syncTimeoutRef.current = setTimeout(async () => {
          setIsSyncing(true);
          await syncStateToCloud(newState.syncCode!, newState);
          setIsSyncing(false);
        }, delay);
      }
    },
    []
  );

  // 3. 4-Hour Recurring Reminder Ticker
  useEffect(() => {
    if (!state || !state.reminderEnabled) return;

    const intervalMs = (state.reminderIntervalHours || 4) * 60 * 60 * 1000;

    const reminderInterval = setInterval(() => {
      const todayStr = getTodayDateString();
      const todayRec = state.dailyRecords[todayStr] || {
        date: todayStr,
        sittingMinutes: 0,
        mlCompleted: false,
        mlDayNumber: state.currentDayML,
        rustCompleted: false,
        rustDayNumber: state.currentDayRust,
        collegeStudyMinutes: 0,
        collegeSkipped: isBeforeDec1(todayStr),
        gymCompleted: false,
        waterMl: 0
      };

      const payload = getPendingItemsDescription(todayRec, state);
      triggerBrowserNotification(payload.title, payload.body, state.soundEnabled);
    }, intervalMs);

    return () => clearInterval(reminderInterval);
  }, [state]);

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center font-mono text-xs text-zinc-500">
        Loading Study Command Matrix...
      </div>
    );
  }

  const currentRecord: DailyTrackingRecord = state.dailyRecords[selectedDate] || {
    date: selectedDate,
    sittingMinutes: 0,
    sittingNotes: "",
    mlCompleted: false,
    mlDayNumber: state.currentDayML,
    rustCompleted: false,
    rustDayNumber: state.currentDayRust,
    collegeStudyMinutes: 0,
    collegeSkipped: isBeforeDec1(selectedDate),
    gymCompleted: false,
    waterMl: 0
  };

  const handleUpdateRecord = (updates: Partial<DailyTrackingRecord>) => {
    const updatedRec: DailyTrackingRecord = {
      ...currentRecord,
      ...updates
    };

    const nextState: StudyState = {
      ...state,
      dailyRecords: {
        ...state.dailyRecords,
        [selectedDate]: updatedRec
      }
    };

    persistState(nextState);
  };

  const handleUpdateState = (updates: Partial<StudyState>) => {
    const nextState: StudyState = {
      ...state,
      ...updates
    };
    persistState(nextState);
  };

  const handlePushCloud = async () => {
    if (!state.syncCode) return;
    setIsSyncing(true);
    await syncStateToCloud(state.syncCode, state);
    setIsSyncing(false);
  };

  const handlePullCloud = async (code: string): Promise<boolean> => {
    setIsSyncing(true);
    const res = await fetchStateFromCloud(code);
    setIsSyncing(false);
    if (res.success && res.state) {
      persistState(res.state, false);
      return true;
    }
    return false;
  };

  const dailyScore: DailyScoreBreakdown = calculateDailyScore(currentRecord);
  const weeklySummary: WeeklyScoreSummary = calculateWeeklySummary(
    Object.values(state.dailyRecords),
    selectedDate
  );

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors">
      {/* Minimal Header */}
      <Header
        state={state}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        onOpenSync={() => setIsSyncModalOpen(true)}
        onOpenReminder={() => setIsReminderModalOpen(true)}
        onToggleSound={() => handleUpdateState({ soundEnabled: !state.soundEnabled })}
        isSyncing={isSyncing}
        onTriggerSync={handlePushCloud}
      />

      {/* Main Content Area: Left Sidebar (Mon-Sun) + In Front Daily Goals */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 lg:p-6 space-y-6">
        <div className="flex flex-col lg:flex-row items-start gap-5">
          {/* Left Sidebar: Monday to Sunday Days & Discipline Index */}
          <SidebarWeekly
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            dailyRecords={state.dailyRecords}
            weeklySummary={weeklySummary}
          />

          {/* Right Main Panel: In Front of Left Sidebar, Daily Goals */}
          <main className="flex-1 w-full space-y-4">
            {/* 1. Exam Countdown (16 Dec) & 1h College Allotment */}
            <ExamCountdownBanner
              record={currentRecord}
              selectedDate={selectedDate}
              onUpdateRecord={handleUpdateRecord}
            />

            {/* 2. Daily Goal Completion & 40/40/20 Breakdown */}
            <ScoreDashboard
              dailyScore={dailyScore}
              weeklySummary={weeklySummary}
            />

            {/* 3. Deep Focus / Sitting Tracker (40% Weight) */}
            <SittingFocusTracker
              record={currentRecord}
              onUpdateRecord={handleUpdateRecord}
              onPlaySound={state.soundEnabled ? playReminderChime : undefined}
            />

            {/* 4. Dual 20-Day Parallel Tracks (CampusX ML & Rust) */}
            <ParallelStudiesView
              state={state}
              record={currentRecord}
              selectedDate={selectedDate}
              onUpdateState={handleUpdateState}
              onUpdateRecord={handleUpdateRecord}
              onPlaySound={state.soundEnabled ? playReminderChime : undefined}
            />

            {/* 5. Hydration & Gym (20% Secondary Bucket) */}
            <GymAndWaterTracker
              record={currentRecord}
              selectedDate={selectedDate}
              onUpdateRecord={handleUpdateRecord}
              onPlaySound={state.soundEnabled ? playReminderChime : undefined}
            />
          </main>
        </div>

        {/* Bottom Section: Weekly Schedule Matrix & Checks */}
        <WeeklyScheduleBottom
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          dailyRecords={state.dailyRecords}
          weeklySummary={weeklySummary}
        />
      </div>

      {/* Modals */}
      <SyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        state={state}
        onUpdateState={(s) => persistState(s, true)}
        onPushCloud={handlePushCloud}
        onPullCloud={handlePullCloud}
        isSyncing={isSyncing}
      />

      <ReminderModal
        isOpen={isReminderModalOpen}
        onClose={() => setIsReminderModalOpen(false)}
        state={state}
        record={currentRecord}
        onUpdateState={handleUpdateState}
      />

      {/* Minimal Footer */}
      <footer className="border-t clean-border py-4 px-4 text-center text-xs text-zinc-400 font-mono">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>STUDY COMMAND &bull; SCIENTIFIC TRACKER</span>
          <span>SYNC ROOM: {state.syncCode}</span>
        </div>
      </footer>
    </div>
  );
}
