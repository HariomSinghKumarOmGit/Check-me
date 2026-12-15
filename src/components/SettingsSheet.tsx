"use client";

import React, { useState } from "react";
import {
  X,
  Bell,
  Moon,
  Sun,
  Monitor,
  Cloud,
  Calendar,
  Sparkles,
  Download,
  Upload,
  Clock,
  BookOpen,
  Dumbbell,
  Flame,
  CheckCircle2,
  RotateCcw,
  Check,
  Send,
  Smartphone,
  Plus,
  Trash2,
  Volume2,
  AlarmClock,
  Star
} from "lucide-react";
import { AppSettings, StudyState, DailyTrackingRecord, CustomScheduledTimer, CustomTimerMode, ScheduledPriority } from "@/types/tracker";
import { addDaysToDateStr, formatNiceDate } from "@/lib/dateUtils";
import { registerPushSubscription, triggerComprehensiveTestPush, playAppleHapticChime, showBrowserNotification, getPushSupportInfo, PushSupportInfo } from "@/lib/notifications";
import { buildWeeklyHistory, calculateStreak, getDaysUntilExam } from "@/lib/scoring";
import { getTodayDateString, createDefaultRecord } from "@/lib/storage";
import { calculateDayHalves, calculateSixDailyAlarms, DailyAlarmSlot, formatDurationHM } from "@/lib/sleepSchedule";
import { CircularRing } from "@/components/CircularRing";
import { SyllabusSection } from "@/components/SyllabusSection";
import { SittingSection } from "@/components/SittingSection";
import { SmallExtrasSection } from "@/components/SmallExtrasSection";
import { NotionCalendarView } from "@/components/NotionCalendarView";
import { PushPlanViewer } from "@/components/PushPlanViewer";
import { WorkCheckinStrip } from "@/components/WorkCheckinStrip";

interface SettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  state: StudyState;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  onManualSync: () => Promise<void>;
  onPullSync: (passcode: string) => Promise<boolean>;
  isSyncing: boolean;
  onResetAllData?: () => void;
  initialTab?: "calendar" | "push" | "details" | "tweaks";
  onStartSleep?: () => void;
  onStopSleepAndStartDay?: () => void;
  onTriggerAlarm?: (alarm: DailyAlarmSlot) => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  isOpen,
  onClose,
  state,
  selectedDate,
  onSelectDate,
  onUpdateSettings,
  onUpdateRecord,
  onManualSync,
  onPullSync,
  isSyncing,
  onResetAllData,
  initialTab,
  onStartSleep,
  onStopSleepAndStartDay,
  onTriggerAlarm
}) => {
  const { settings, dailyRecords } = state;
  const [activeTab, setActiveTab] = useState<"calendar" | "push" | "details" | "tweaks">(initialTab || "tweaks");
  const [pushStatus, setPushStatus] = useState<string>("");
  const [pullCode, setPullCode] = useState(settings.syncPasscode || "");
  const [isSendingTestPush, setIsSendingTestPush] = useState(false);
  const [supportInfo, setSupportInfo] = useState<PushSupportInfo | null>(null);

  React.useEffect(() => {
    setSupportInfo(getPushSupportInfo());
  }, []);

  // Manual sleep timing state
  const [manualBedtime, setManualBedtime] = useState("23:30");
  const [manualWakeTime, setManualWakeTime] = useState("07:00");
  const [sleepTestStatus, setSleepTestStatus] = useState<string>("");
  const [isTestingSleepPush, setIsTestingSleepPush] = useState(false);

  // Custom scheduled timer builder state
  const [newTimerLabel, setNewTimerLabel] = useState("Back to work");
  const [newTimerTime, setNewTimerTime] = useState("15:00");
  const [newTimerMode, setNewTimerMode] = useState<CustomTimerMode>("buzz_30s");
  const [newTimerRepeat, setNewTimerRepeat] = useState(false);

  // Scheduled Priority builder state (managed solely from Settings)
  const [newPriorityTitle, setNewPriorityTitle] = useState("");
  const [newPriorityStart, setNewPriorityStart] = useState(selectedDate || "2026-12-16");
  const [newPriorityEnd, setNewPriorityEnd] = useState(selectedDate || "2026-12-26");
  const [newPriorityWithTimer, setNewPriorityWithTimer] = useState(false);
  const [newPriorityTime, setNewPriorityTime] = useState("09:00");
  const [newPriorityMode, setNewPriorityMode] = useState<CustomTimerMode>("buzz_30s");

  // Sync active tab if initialTab changes when opening
  React.useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const handleSendTestPush = async () => {
    setIsSendingTestPush(true);
    setPushStatus("Sending live test notification...");
    try {
      const res = await triggerComprehensiveTestPush(settings.syncPasscode);
      setPushStatus(res.message);
    } catch (err) {
      setPushStatus("Failed to send test push: " + String(err));
    } finally {
      setIsSendingTestPush(false);
    }
  };

  if (!isOpen) return null;

  const todayStr = getTodayDateString();
  const currentRecord = dailyRecords[selectedDate] || createDefaultRecord(selectedDate, settings.startDate);

  const weeks = buildWeeklyHistory(dailyRecords, settings.startDate, todayStr, 6);
  const overallStreak = calculateStreak(dailyRecords, todayStr);
  const daysUntilExam = getDaysUntilExam(settings.examDate, selectedDate);

  const handleThemeChange = (theme: "system" | "light" | "dark") => {
    onUpdateSettings({ theme });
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
  };

  const handleEnablePush = async () => {
    setPushStatus("Registering push notifications...");
    const res = await registerPushSubscription(settings.syncPasscode);
    if (res.success) {
      setPushStatus("Push notifications enabled!");
      setSupportInfo(getPushSupportInfo());
    } else {
      setPushStatus(`Error: ${res.error || "Failed to enable"}`);
    }
  };

  const handleExportData = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
    const dlAnchor = document.createElement("a");
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `daily-pulse-backup-${todayStr}.json`);
    dlAnchor.click();
  };

  const handleRestoreReminder = () => {
    onUpdateRecord({ dismissedExamReminder: false });
  };

  const isSleeping = Boolean(state.activeSleep?.isSleeping);
  const sleepStart = currentRecord.sleepStartTime || (state.activeSleep?.startedAt ? state.activeSleep.startedAt : undefined);
  const sleepEnd = currentRecord.sleepEndTime;
  const sleepCalc = calculateDayHalves(sleepStart, sleepEnd, selectedDate);

  const handleSaveSleepSchedule = () => {
    playAppleHapticChime();
    const [by, bm, bd] = selectedDate.split("-").map(Number);
    const [bH, bM] = manualBedtime.split(":").map(Number);
    const [wH, wM] = manualWakeTime.split(":").map(Number);

    const bedDate = new Date(by, bm - 1, bd - 1, bH, bM, 0);
    const wakeDate = new Date(by, bm - 1, bd, wH, wM, 0);

    const diffMins = Math.round((wakeDate.getTime() - bedDate.getTime()) / (60 * 1000));
    const calc = calculateDayHalves(bedDate.toISOString(), wakeDate.toISOString(), selectedDate);

    onUpdateRecord({
      sleepStartTime: bedDate.toISOString(),
      sleepEndTime: wakeDate.toISOString(),
      sleepDurationMinutes: diffMins,
      halfTime: calc.halfTimeStr
    });
    setSleepTestStatus("Schedule saved! Notification set.");
    setTimeout(() => setSleepTestStatus(""), 3000);
  };

  const handleTestMiddayNotification = async () => {
    setIsTestingSleepPush(true);
    setSleepTestStatus("Sending notification...");
    try {
      playAppleHapticChime();
      showBrowserNotification("📝 Daily Midday Check-in", {
        body: "Time for your midday review! Tap to log your morning accomplishments.",
        tag: "midday-review"
      });
      const res = await triggerComprehensiveTestPush(settings.syncPasscode);
      setSleepTestStatus(res.message);
    } catch (err) {
      setSleepTestStatus("Notice: " + String(err));
    } finally {
      setIsTestingSleepPush(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 dark:bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div
        className="w-full max-w-xl max-h-[90vh] bg-white dark:bg-[#121214] rounded-t-3xl sm:rounded-3xl border border-zinc-200/80 dark:border-zinc-800/80 shadow-2xl flex flex-col overflow-hidden transition-all duration-300"
      >
        {/* Sheet Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Details &amp; Settings
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Full consistency calendar, timers, and tweaks
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-3 sm:px-4 pt-3 pb-2 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("calendar")}
            className={`py-2 px-2 sm:px-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1 flex-shrink-0 ${
              activeTab === "calendar"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-zinc-100 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70"
            }`}
          >
            <span>🌕</span>
            <span>Notion Cal</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("push")}
            className={`py-2 px-2 sm:px-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1 flex-shrink-0 ${
              activeTab === "push"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-zinc-100 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70"
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Push Plan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("details")}
            className={`py-2 px-2 sm:px-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1 flex-shrink-0 ${
              activeTab === "details"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-zinc-100 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Timers</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("tweaks")}
            className={`py-2 px-2 sm:px-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1 flex-shrink-0 ${
              activeTab === "tweaks"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-zinc-100 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>

        {/* Sheet Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {activeTab === "calendar" ? (
            <NotionCalendarView
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
              dailyRecords={dailyRecords}
              onUpdateRecord={onUpdateRecord}
              onNavigateToTrackerDate={(date) => {
                onSelectDate(date);
                onClose();
              }}
            />
          ) : activeTab === "push" ? (
            <PushPlanViewer
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
              onSendTestNotification={handleSendTestPush}
              isSendingTest={isSendingTestPush}
              pushStatus={pushStatus}
              onNavigateToTrackerDate={(date) => {
                onSelectDate(date);
                onClose();
              }}
            />
          ) : activeTab === "details" ? (
            <>
              {/* Streak Banner */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-200/70 dark:border-blue-900/50 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center">
                    <Flame className="w-5 h-5 fill-orange-500" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      Overall Streak: {overallStreak} Days
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Keep up the daily momentum until exams!
                    </p>
                  </div>
                </div>

                <span className="text-xs font-bold text-blue-700 dark:text-blue-300 px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-900/50">
                  {daysUntilExam} Days to Exam
                </span>
              </div>

              {/* 1. STACKED WEEKS IN ONE SINGLE COLUMN */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Weekly Progress (Single Column)
                  </h3>
                  <span className="text-[11px] text-zinc-400">Tap any day to switch</span>
                </div>

                <div className="space-y-4">
                  {weeks.map((week) => (
                    <div
                      key={week.weekNumber}
                      className="p-3.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                            {week.label}
                          </span>
                          <span className="text-[10px] text-zinc-400 ml-2">
                            {week.startDate} to {week.endDate}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                          Avg: {week.averageScore}%
                        </span>
                      </div>

                      {/* Stack of days in one single column */}
                      <div className="space-y-1.5 flex flex-col">
                        {week.days.map((day) => (
                          <CircularRing
                            key={day.date}
                            dayName={day.dayName}
                            dayOfMonth={day.dayOfMonth}
                            score={day.score}
                            isSelected={day.date === selectedDate}
                            isToday={day.isToday}
                            horizontalRow={true}
                            dateString={day.date}
                            onClick={() => {
                              onSelectDate(day.date);
                              onClose();
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Deep-Work Sitting Hours Timer */}
              <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Deep Work Sitting Hours
                </h3>
                <SittingSection
                  record={currentRecord}
                  onUpdateRecord={onUpdateRecord}
                />
              </div>

              {/* 3. Syllabus Tracks & Topics */}
              <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Syllabus Tracks &amp; Materials
                </h3>
                <SyllabusSection
                  record={currentRecord}
                  onUpdateRecord={onUpdateRecord}
                />
              </div>

              {/* 4. Small Extras: College & Gym */}
              <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  College Study &amp; Gym Logs
                </h3>
                <SmallExtrasSection
                  record={currentRecord}
                  onUpdateRecord={onUpdateRecord}
                />
              </div>
            </>
          ) : (
            <>
              {/* TWEAKS & SETTINGS TAB */}
              {/* Night Schedule & Sleep Tracker Feature */}
              <div className="p-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/50 via-purple-50/20 to-indigo-50/50 dark:from-indigo-950/20 dark:via-purple-950/10 dark:to-indigo-950/20 space-y-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm shadow-sm">
                      🌙
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <span>Sleep &amp; Awake Calculator</span>
                        {isSleeping && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 animate-pulse">
                            ● Sleeping
                          </span>
                        )}
                      </h3>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {currentRecord.sleepStartTime || currentRecord.sleepEndTime
                          ? `Slept ${sleepCalc.bedtimeStr} → Woke ${sleepCalc.wakeTimeStr} (${sleepCalc.sleepDurationFormatted} sleep)`
                          : `Default wake 07:00 AM • Midday notification at ~${sleepCalc.halfTimeStr}`}
                      </p>
                    </div>
                  </div>

                  {/* Quick Action Button: Start Sleep / Woke Up */}
                  {isSleeping ? (
                    <button
                      type="button"
                      onClick={() => {
                        playAppleHapticChime();
                        onStopSleepAndStartDay?.();
                      }}
                      className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                    >
                      <Sun className="w-3.5 h-3.5 text-zinc-950" />
                      <span>Woke Up</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playAppleHapticChime();
                        onStartSleep?.();
                      }}
                      className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                    >
                      <Moon className="w-3.5 h-3.5 text-white" />
                      <span>Start Sleep</span>
                    </button>
                  )}
                </div>

                {/* Bedtime & Wake Time Adjustments */}
                <div className="p-3 rounded-xl bg-white/70 dark:bg-zinc-900/60 border border-indigo-100 dark:border-indigo-950/60 space-y-2.5">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 block mb-1">
                        Bedtime (Sleep Start)
                      </label>
                      <input
                        type="time"
                        value={manualBedtime}
                        onChange={(e) => setManualBedtime(e.target.value)}
                        className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100 font-mono text-xs focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 block mb-1">
                        Wake Time (Start Day)
                      </label>
                      <input
                        type="time"
                        value={manualWakeTime}
                        onChange={(e) => setManualWakeTime(e.target.value)}
                        className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100 font-mono text-xs focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveSleepSchedule}
                    className="w-full py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Sleep Schedule</span>
                  </button>
                </div>

                {/* Midday Review Notification Card (Replacing 1st half / 2nd half schedule) */}
                <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/40 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span className="font-bold text-zinc-800 dark:text-zinc-200">
                        Midday Review Notification
                      </span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold">
                      Around ~{sleepCalc.halfTimeStr}
                    </span>
                  </div>

                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    You will automatically receive a notification at midday (~{sleepCalc.halfTimeStr}) to review your goals and log your progress.
                  </p>

                  <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleTestMiddayNotification}
                      disabled={isTestingSleepPush}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-medium text-[11px] hover:bg-indigo-700 transition-colors flex items-center gap-1 disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      <span>{isTestingSleepPush ? "Sending..." : "Test Notification"}</span>
                    </button>

                    {sleepTestStatus && (
                      <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-mono truncate max-w-[200px]">
                        {sleepTestStatus}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Exam & Daily Reminder Settings */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-blue-600" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                      Exam Datesheet &amp; Reminders
                    </h3>
                  </div>
                  <a
                    href="/api/calendar/ics"
                    download="semester-exam-datesheet.ics"
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download .ics</span>
                  </a>
                </div>

                <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 text-xs">
                  <p className="font-semibold text-blue-900 dark:text-blue-200">
                    Official Semester Datesheet Active
                  </p>
                  <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5">
                    Nov Midterms (16–20 Nov) • Practical Labs (26 Nov – 04 Dec, Shift 2) • Holidays (5 Dec) • Finals (16–26 Dec)
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-zinc-600 dark:text-zinc-400 block">
                    Target Exam Date
                  </label>
                  <input
                    type="date"
                    value={settings.examDate}
                    onChange={(e) => onUpdateSettings({ examDate: e.target.value })}
                    className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Currently: {daysUntilExam} days remaining. The top banner calculates countdown every day.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-zinc-600 dark:text-zinc-400 block">
                    Daily Reminder Message
                  </label>
                  <input
                    type="text"
                    value={settings.examReminderTitle || "Prepare for CM Exam Today"}
                    onChange={(e) => onUpdateSettings({ examReminderTitle: e.target.value })}
                    placeholder="e.g. Prepare for CM Exam Today"
                    className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {(currentRecord.dismissedExamReminder || currentRecord.dismissedEveningNudge) && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {currentRecord.dismissedExamReminder && (
                      <button
                        type="button"
                        onClick={handleRestoreReminder}
                        className="text-xs px-3 py-1.5 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-medium hover:bg-blue-200 transition-colors flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore Today&apos;s Cut Reminder Banner</span>
                      </button>
                    )}
                    {currentRecord.dismissedEveningNudge && (
                      <button
                        type="button"
                        onClick={() => onUpdateRecord({ dismissedEveningNudge: false })}
                        className="text-xs px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 font-medium hover:bg-amber-200 transition-colors flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore Evening Points Nudge</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Daily Points Allotment Breakdown (100 Points) */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span>Daily Points Allotment (100 Pts Total)</span>
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
                    7:00 AM Routine
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Points are evaluated and allotted every morning at 7:00 AM based on completed items:
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-900 flex justify-between items-center">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">Sit Empty 4-6 hr</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">40 pts</span>
                  </div>
                  <div className="p-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-900 flex justify-between items-center">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">ML Learning</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">30 pts</span>
                  </div>
                  <div className="p-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-900 flex justify-between items-center">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">Rust Learning</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">10 pts</span>
                  </div>
                  <div className="p-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-900 flex justify-between items-center">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">College Studies</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">10 pts</span>
                  </div>
                  <div className="p-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-900 flex justify-between items-center">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">Gym</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">6 pts</span>
                  </div>
                  <div className="p-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-900 flex justify-between items-center">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">Drink Water</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">4 pts</span>
                  </div>
                </div>
              </div>

              {/* Theme Settings */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                  Appearance &amp; Theme
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleThemeChange("light")}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                      settings.theme === "light"
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleThemeChange("dark")}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                      settings.theme === "dark"
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dark</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleThemeChange("system")}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                      settings.theme === "system"
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>System</span>
                  </button>
                </div>
              </div>

              {/* App Customization */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                  App Customization
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-zinc-500 block mb-1">App Name</label>
                    <input
                      type="text"
                      value={settings.appName || "Daily Pulse"}
                      onChange={(e) => onUpdateSettings({ appName: e.target.value })}
                      className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-500 block mb-1">Avatar Letter</label>
                    <input
                      type="text"
                      maxLength={2}
                      value={settings.userAvatarLetter || "A"}
                      onChange={(e) => onUpdateSettings({ userAvatarLetter: e.target.value.toUpperCase() })}
                      className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 text-center font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Pinned Priorities & Date Ranges (Shown at top of Home Page; managed here) */}
              <div className="p-4 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/30 dark:bg-amber-950/15 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <span>Pinned Priorities &amp; Date Ranges</span>
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      e.g. Dec 16–26 Study for Paper, Dec 27–29 Sale Team, Jan 1 Party. Shown at top of home screen.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white/80 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/70 space-y-2.5">
                  <input
                    type="text"
                    value={newPriorityTitle}
                    onChange={(e) => setNewPriorityTitle(e.target.value)}
                    placeholder="Priority title (e.g. Study for Paper)"
                    className="w-full text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-zinc-500 block mb-0.5">Start Date</label>
                      <input
                        type="date"
                        value={newPriorityStart}
                        onChange={(e) => setNewPriorityStart(e.target.value)}
                        className="w-full text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500 block mb-0.5">End Date</label>
                      <input
                        type="date"
                        value={newPriorityEnd}
                        onChange={(e) => setNewPriorityEnd(e.target.value)}
                        className="w-full text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100 font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNewPriorityEnd(newPriorityStart)}
                        className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-zinc-100 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                      >
                        1 Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewPriorityEnd(addDaysToDateStr(newPriorityStart, 6))}
                        className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-zinc-100 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                      >
                        1 Week (+7d)
                      </button>
                    </div>

                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newPriorityWithTimer}
                        onChange={(e) => setNewPriorityWithTimer(e.target.checked)}
                        className="rounded border-zinc-300 dark:border-zinc-600 text-amber-500"
                      />
                      <span>Add timer alert</span>
                    </label>
                  </div>

                  {newPriorityWithTimer && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={newPriorityTime}
                        onChange={(e) => setNewPriorityTime(e.target.value)}
                        className="flex-1 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100 font-mono"
                      />
                      <select
                        value={newPriorityMode}
                        onChange={(e) => setNewPriorityMode(e.target.value as CustomTimerMode)}
                        className="text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2 py-1.5 text-zinc-900 dark:text-zinc-100"
                      >
                        <option value="buzz_30s">30s Buzz</option>
                        <option value="buzz_3m">3m Reset</option>
                        <option value="simple">Simple</option>
                      </select>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPriorityTitle.trim() || !newPriorityStart) return;
                        const end = newPriorityEnd && newPriorityEnd >= newPriorityStart ? newPriorityEnd : newPriorityStart;
                        const item: ScheduledPriority = {
                          id: `prio-${Date.now()}`,
                          title: newPriorityTitle.trim(),
                          startDate: newPriorityStart,
                          endDate: end,
                          enabled: true,
                          ...(newPriorityWithTimer && newPriorityTime
                            ? { timerTimeHHMM: newPriorityTime, timerMode: newPriorityMode }
                            : {})
                        };
                        onUpdateSettings({
                          scheduledPriorities: [...(settings.scheduledPriorities || []), item]
                        });
                        setNewPriorityTitle("");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-xs font-bold flex items-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Priority</span>
                    </button>
                  </div>

                  {(settings.scheduledPriorities || []).length > 0 && (
                    <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-700/60 space-y-1.5">
                      {(settings.scheduledPriorities || []).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-700/50 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              ★ {p.title}
                            </div>
                            <div className="text-[10px] text-zinc-400 font-mono">
                              {p.startDate === p.endDate
                                ? formatNiceDate(p.startDate)
                                : `${formatNiceDate(p.startDate)} – ${formatNiceDate(p.endDate)}`}
                              {p.timerTimeHHMM ? ` · ⏰ ${p.timerTimeHHMM}` : ""}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const updated = (settings.scheduledPriorities || []).map((item) =>
                                  item.id === p.id ? { ...item, enabled: !item.enabled } : item
                                );
                                onUpdateSettings({ scheduledPriorities: updated });
                              }}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                p.enabled
                                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                  : "bg-zinc-200 dark:bg-zinc-700 text-zinc-500"
                              }`}
                            >
                              {p.enabled ? "On" : "Off"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = (settings.scheduledPriorities || []).filter((item) => item.id !== p.id);
                                onUpdateSettings({ scheduledPriorities: updated });
                              }}
                              className="p-1 text-zinc-400 hover:text-rose-500 transition-colors"
                              aria-label="Delete priority"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Daily 6-Alarm Focus Schedule (Moved to Settings) */}
              <WorkCheckinStrip
                dateStr={selectedDate}
                record={currentRecord}
                onTestAlarm={(alarm) => {
                  onTriggerAlarm?.(alarm);
                  onClose();
                }}
              />

              {/* Notifications & Custom Scheduled Timers */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-blue-600" />
                      <span>Notifications &amp; Scheduled Timers</span>
                      {supportInfo?.permission === "granted" && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-semibold">
                          Active
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      6 daily alarms + custom timers • {isSleeping ? "🌙 Sleeping — all alarms auto-muted" : "Auto-muted while sleeping"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={handleSendTestPush}
                      disabled={isSendingTestPush}
                      className="text-xs px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors disabled:opacity-50"
                    >
                      {isSendingTestPush ? "Sending..." : "Simple Push"}
                    </button>
                    <button
                      type="button"
                      onClick={handleEnablePush}
                      className="text-xs px-3 py-1.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
                    >
                      {supportInfo?.permission === "granted" ? "Re-sync Push" : "Enable Push"}
                    </button>
                  </div>
                </div>

                {/* Quick Alarm / Notification Triggers */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      playAppleHapticChime();
                      await showBrowserNotification("🔔 Quick Check-in", {
                        body: "Simple notification test from Settings.",
                        tag: `simple-test-${Date.now()}`
                      });
                      setPushStatus("Simple notification sent!");
                    }}
                    className="px-2 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700/70 flex items-center justify-center gap-1 transition-colors"
                  >
                    <Bell className="w-3 h-3 text-blue-500" />
                    <span>Simple</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const alarms = calculateSixDailyAlarms(currentRecord.sleepStartTime, currentRecord.sleepEndTime, todayStr);
                      const sample = alarms.find((a) => a.type === "checkin") || alarms[1];
                      if (onTriggerAlarm && sample) {
                        onTriggerAlarm(sample);
                        onClose();
                      }
                    }}
                    className="px-2 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-100/70 flex items-center justify-center gap-1 transition-colors"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>30s Buzz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const alarms = calculateSixDailyAlarms(currentRecord.sleepStartTime, currentRecord.sleepEndTime, todayStr);
                      const sample = alarms.find((a) => a.type === "reset") || alarms[0];
                      if (onTriggerAlarm && sample) {
                        onTriggerAlarm(sample);
                        onClose();
                      }
                    }}
                    className="px-2 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-[11px] font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 flex items-center justify-center gap-1 transition-colors"
                  >
                    <AlarmClock className="w-3 h-3" />
                    <span>3m Reset</span>
                  </button>
                </div>

                {/* Add Custom Scheduled Timer */}
                <div className="p-3 rounded-xl bg-white/80 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                      Add Scheduled Timer
                    </span>
                    <div className="flex items-center gap-1">
                      {[15, 30, 60].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            const target = new Date(Date.now() + mins * 60 * 1000);
                            const hh = String(target.getHours()).padStart(2, "0");
                            const mm = String(target.getMinutes()).padStart(2, "0");
                            setNewTimerTime(`${hh}:${mm}`);
                          }}
                          className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-zinc-100 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                        >
                          +{mins === 60 ? "1h" : `${mins}m`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newTimerLabel}
                      onChange={(e) => setNewTimerLabel(e.target.value)}
                      placeholder="Timer label (e.g. Back to DSA)"
                      className="w-full text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={newTimerTime}
                        onChange={(e) => setNewTimerTime(e.target.value)}
                        className="flex-1 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-zinc-900 dark:text-zinc-100 font-mono"
                      />
                      <select
                        value={newTimerMode}
                        onChange={(e) => setNewTimerMode(e.target.value as CustomTimerMode)}
                        className="text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2 py-1.5 text-zinc-900 dark:text-zinc-100"
                      >
                        <option value="buzz_30s">30s Buzz</option>
                        <option value="buzz_3m">3m Reset</option>
                        <option value="simple">Simple</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newTimerRepeat}
                        onChange={(e) => setNewTimerRepeat(e.target.checked)}
                        className="rounded border-zinc-300 dark:border-zinc-600 text-blue-600"
                      />
                      <span>Repeat daily</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newTimerTime) return;
                        const entry: CustomScheduledTimer = {
                          id: `timer-${Date.now()}`,
                          label: newTimerLabel.trim() || "Scheduled Reminder",
                          timeHHMM: newTimerTime,
                          mode: newTimerMode,
                          enabled: true,
                          repeatDaily: newTimerRepeat
                        };
                        const nextTimers = [...(settings.customTimers || []), entry];
                        onUpdateSettings({ customTimers: nextTimers });
                        setPushStatus(`Scheduled "${entry.label}" for ${entry.timeHHMM}`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Timer</span>
                    </button>
                  </div>

                  {/* List of Custom Scheduled Timers */}
                  {(settings.customTimers || []).length > 0 && (
                    <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-700/60 space-y-1.5">
                      {(settings.customTimers || []).map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-700/50 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                {t.timeHHMM}
                              </span>
                              <span className="truncate text-zinc-700 dark:text-zinc-300">
                                {t.label}
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-400">
                              {t.mode === "buzz_3m" ? "3m Reset Buzz" : t.mode === "buzz_30s" ? "30s Buzz" : "Simple"} • {t.repeatDaily ? "Daily" : "Once"}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const updated = (settings.customTimers || []).map((item) =>
                                  item.id === t.id ? { ...item, enabled: !item.enabled } : item
                                );
                                onUpdateSettings({ customTimers: updated });
                              }}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                t.enabled
                                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                  : "bg-zinc-200 dark:bg-zinc-700 text-zinc-500"
                              }`}
                            >
                              {t.enabled ? "On" : "Off"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = (settings.customTimers || []).filter((item) => item.id !== t.id);
                                onUpdateSettings({ customTimers: updated });
                              }}
                              className="p-1 text-zinc-400 hover:text-rose-500 transition-colors"
                              aria-label="Delete timer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {supportInfo?.needsHomeScreenInstall && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                    <Smartphone className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <strong>iPhone Setup</strong>: Apple requires saving to Home Screen. Tap <strong>Share</strong> ➔ <strong>&apos;Add to Home Screen&apos;</strong>, then open Check me from your Home Screen to enable push notifications.
                    </div>
                  </div>
                )}

                {pushStatus && (
                  <p className="text-[11px] font-mono text-zinc-500">{pushStatus}</p>
                )}
              </div>

              {/* Cloud Sync & Backup */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      Sync &amp; Backup
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      Sync state across your phone and laptop
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportData}
                    className="text-xs px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center gap-1 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export JSON</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={pullCode}
                    onChange={(e) => setPullCode(e.target.value)}
                    placeholder="Sync Passcode"
                    className="flex-1 text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono text-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ syncPasscode: pullCode });
                      onManualSync();
                    }}
                    disabled={isSyncing}
                    className="text-xs px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {isSyncing ? "Syncing..." : "Sync Cloud"}
                  </button>
                </div>

                {/* Reset Progress to 0 */}
                {onResetAllData && (
                  <div className="pt-2 border-t border-zinc-200/60 dark:border-zinc-700/60 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                        Reset All Progress to 0
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        Zero out all milestone checks &amp; sync fresh state to database
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onResetAllData}
                      className="text-xs px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors flex items-center gap-1.5 flex-shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset to 0</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
