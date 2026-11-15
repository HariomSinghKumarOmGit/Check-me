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
  RotateCcw
} from "lucide-react";
import { AppSettings, StudyState, DailyTrackingRecord } from "@/types/tracker";
import { registerPushSubscription } from "@/lib/notifications";
import { buildWeeklyHistory, calculateStreak, getDaysUntilExam } from "@/lib/scoring";
import { getTodayDateString, createDefaultRecord } from "@/lib/storage";
import { CircularRing } from "@/components/CircularRing";
import { SyllabusSection } from "@/components/SyllabusSection";
import { SittingSection } from "@/components/SittingSection";
import { SmallExtrasSection } from "@/components/SmallExtrasSection";
import { NotionCalendarView } from "@/components/NotionCalendarView";
import { PushPlanViewer } from "@/components/PushPlanViewer";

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
  onResetAllData
}) => {
  const { settings, dailyRecords } = state;
  const [activeTab, setActiveTab] = useState<"calendar" | "push" | "details" | "tweaks">("calendar");
  const [pushStatus, setPushStatus] = useState<string>("");
  const [pullCode, setPullCode] = useState(settings.syncPasscode || "");
  const [isSendingTestPush, setIsSendingTestPush] = useState(false);

  const handleSendTestPush = async () => {
    setIsSendingTestPush(true);
    setPushStatus("Sending live test notification...");
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setPushStatus(`Test push delivered to ${data.sent} device(s)!`);
      } else {
        setPushStatus(`Push status: ${data.error || "No active subscriber yet. Click 'Enable Push' first!"}`);
      }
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
                    Nov Midterms (16–20 Nov) • Practical Labs (26 Nov – 02 Dec) • Holidays (5 Dec) • Finals (16–26 Dec)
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

                {currentRecord.dismissedExamReminder && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleRestoreReminder}
                      className="text-xs px-3 py-1.5 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-medium hover:bg-blue-200 transition-colors flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore Today&apos;s Cut Reminder Banner</span>
                    </button>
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

              {/* Push Notifications */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      4-Hour Reminder Notifications
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      Sends alerts to phone/desktop every 4 hours
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnablePush}
                    className="text-xs px-3 py-1.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
                  >
                    Enable Push
                  </button>
                </div>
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
