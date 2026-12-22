"use client";

import React, { useState, useEffect } from "react";
import { X, ChevronDown, ChevronRight, Settings as SettingsIcon, RotateCcw, Calendar, Sparkles, Moon, Sun, Trash2, Copy, Check } from "lucide-react";
import { DailyTrackingRecord, StudyState } from "@/types/tracker";
import { buildWeeklyHistory, calculateStreak, calculateBestStreak, formatMinutesToHours } from "@/lib/scoring";
import { calculateDayHalves, formatTimeAMPM } from "@/lib/sleepSchedule";
import { playAppleHapticChime } from "@/lib/notifications";
import { CircularRing } from "@/components/CircularRing";
import { getExamEventOnDate } from "@/data/examSchedule";

interface LeftSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  dailyRecords: Record<string, DailyTrackingRecord>;
  startDate?: string;
  todayDateStr: string;
  appName?: string;
  onOpenSettings: () => void;
  onOpenSleepTracker: () => void;
  isSleeping?: boolean;
  record?: DailyTrackingRecord;
  activeSleep?: StudyState["activeSleep"];
  onStartSleep?: () => void;
  onStopSleepAndStartDay?: () => void;
  onLogAwakeNow?: () => void;
  onCancelActiveSleep?: () => void;
  onDeleteSleepRecord?: (dateStr: string) => void;
  onResetAllData?: () => void;
  onOpenDatesheet?: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  isOpen,
  onClose,
  selectedDate,
  onSelectDate,
  dailyRecords,
  startDate = "2026-11-16",
  todayDateStr,
  appName = "Daily Pulse",
  onOpenSettings,
  onOpenSleepTracker,
  isSleeping = false,
  record,
  activeSleep,
  onStartSleep,
  onStopSleepAndStartDay,
  onLogAwakeNow,
  onCancelActiveSleep,
  onDeleteSleepRecord,
  onResetAllData,
  onOpenDatesheet
}) => {
  const [elapsedSleepSeconds, setElapsedSleepSeconds] = useState(0);
  useEffect(() => {
    if (!isSleeping || !activeSleep?.startedAt) {
      setElapsedSleepSeconds(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(activeSleep.startedAt!).getTime()) / 1000));
      setElapsedSleepSeconds(diff);
    };
    update();
    const t = setInterval(update, 30000);
    return () => clearInterval(t);
  }, [isSleeping, activeSleep?.startedAt]);

  const isToday = selectedDate === todayDateStr;
  const hasSleepData = Boolean(
    record && ((record.sleepDurationMinutes && record.sleepDurationMinutes > 0) || record.sleepEndTime)
  );
  const dayHalves = hasSleepData && record
    ? calculateDayHalves(record.sleepStartTime, record.sleepEndTime, record.date)
    : null;
  const sleepStartedDate = activeSleep?.startedAt ? new Date(activeSleep.startedAt) : null;
  const sleepStartedStr = sleepStartedDate ? formatTimeAMPM(sleepStartedDate) : "";
  const expectedWakeStr = sleepStartedDate
    ? formatTimeAMPM(new Date(sleepStartedDate.getTime() + 8 * 60 * 60 * 1000))
    : "";
  const sleepTargetProgress = Math.min(100, Math.round((elapsedSleepSeconds / (8 * 3600)) * 100));
  const formatElapsedShort = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };
  // Generate 11 weeks (Nov 16 through late Jan 2027) covering exam period & post-Dec 26 ML timeline
  const weeks = buildWeeklyHistory(dailyRecords, startDate, todayDateStr, 11);
  const overallStreak = calculateStreak(dailyRecords, todayDateStr);
  const bestStreak = calculateBestStreak(dailyRecords);
  const [copiedWeek, setCopiedWeek] = useState<number | null>(null);

  const handleCopyWeek = (e: React.MouseEvent, week: (typeof weeks)[number]) => {
    e.stopPropagation();
    const totalSittingMins = week.days.reduce(
      (sum, d) => sum + (dailyRecords[d.date]?.sittingMinutes || 0),
      0
    );
    const lines = [
      `## ${week.label} (${week.startDate} to ${week.endDate}) — ${week.averageScore}%`,
      `- Sitting: ${formatMinutesToHours(totalSittingMins)} | Streak: ${overallStreak}d (Best: ${bestStreak}d)`,
      ...week.days.map((d) => {
        const rec = dailyRecords[d.date];
        const note = rec?.syllabusNotes || rec?.sittingNotes || "";
        return `- ${d.date}: ${d.score}%${note ? ` — ${note.replace(/\s+/g, " ").slice(0, 80)}` : ""}`;
      })
    ];
    navigator.clipboard?.writeText(lines.join("\n")).then(() => {
      setCopiedWeek(week.weekNumber);
      setTimeout(() => setCopiedWeek((prev) => (prev === week.weekNumber ? null : prev)), 1500);
    }).catch(() => {});
  };

  // Partition current/upcoming weeks first, and push old/past weeks to the very bottom
  const activeAndUpcomingWeeks = weeks.filter((w) => w.endDate >= todayDateStr);
  const pastWeeks = weeks.filter((w) => w.endDate < todayDateStr);

  // Expanded weeks state: default expand current week & next 2 upcoming weeks; past weeks collapsed
  const [expandedWeeks, setExpandedWeeks] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    activeAndUpcomingWeeks.slice(0, 3).forEach((w) => {
      initial[w.weekNumber] = true;
    });
    return initial;
  });

  const toggleWeek = (weekNum: number) => {
    setExpandedWeeks((prev) => ({
      ...prev,
      [weekNum]: !prev[weekNum]
    }));
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 dark:bg-black/70 backdrop-blur-sm transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Panel - Left Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Schedule and Calendar navigation"
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 max-w-[85vw] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bg-white dark:bg-[#121214] border-r border-zinc-200/80 dark:border-zinc-800/80 shadow-2xl flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          isOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
      >
        {/* Drawer Header with Title, Moon, Settings Symbol & Close Button */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
          <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Schedule &amp; Calendar
          </span>

          <div className="flex items-center gap-0.5">
            {/* Setting symbol only here in the left segment */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              title="Open Settings & Details"
              aria-label="Open Settings"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
            >
              <SettingsIcon className="w-4 h-4 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
            >
              <X className="w-4 h-4 stroke-[2]" />
            </button>
          </div>
        </div>

        {/* Quick Links: Sleep & Awake Calculator, Notion Lunar Calendar & Exam Datesheet */}
        <div className="p-3 border-b border-zinc-100 dark:border-zinc-800 space-y-2.5">
          {/* Sleep & Awake Calculator Card */}
          <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-500/25 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/60 dark:from-indigo-950/50 dark:via-[#14141d] dark:to-violet-950/30 p-3 space-y-2.5 shadow-sm">
            {/* Header Row: Full title, never truncated */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSleepTracker();
              }}
              className="w-full flex items-center justify-between gap-2 text-left group rounded-xl -m-1 p-1 hover:bg-indigo-500/[0.06] dark:hover:bg-white/[0.04] transition-colors"
              aria-label="Open Sleep and Awake Calculator"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                  isSleeping
                    ? "bg-indigo-600 text-white"
                    : "bg-indigo-600/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
                }`}>
                  <Moon className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold leading-tight text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                    Sleep Calculator
                  </p>
                  <p className="text-[11px] leading-snug text-indigo-700/90 dark:text-indigo-300/90 font-medium mt-0.5 tabular-nums">
                    {isSleeping
                      ? `Asleep ${formatElapsedShort(elapsedSleepSeconds)}${expectedWakeStr ? ` • Wake ${expectedWakeStr}` : ""}`
                      : dayHalves
                      ? `${dayHalves.bedtimeStr} → ${dayHalves.wakeTimeStr} (${dayHalves.sleepDurationFormatted})`
                      : "8h cycle & day halves"}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 shrink-0 transition-colors" />
            </button>

            {/* Sleeping progress bar OR logged Day Halves summary */}
            {isSleeping ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-medium text-zinc-600 dark:text-zinc-400 tabular-nums">
                  <span>{sleepStartedStr ? `Started ${sleepStartedStr}` : "Sleeping now"}</span>
                  <span>8h target ({sleepTargetProgress}%)</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-indigo-200/70 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                    style={{ width: `${Math.max(4, sleepTargetProgress)}%` }}
                  />
                </div>
              </div>
            ) : dayHalves ? (
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="px-2 py-1.5 rounded-xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800/80 text-zinc-700 dark:text-zinc-300">
                  <span className="block text-[9px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                    1st Half
                  </span>
                  <span className="font-mono font-semibold text-[10px] tabular-nums">{dayHalves.firstHalfWindow}</span>
                </div>
                <div className="px-2 py-1.5 rounded-xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800/80 text-zinc-700 dark:text-zinc-300">
                  <span className="block text-[9px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                    2nd Half
                  </span>
                  <span className="font-mono font-semibold text-[10px] tabular-nums">{dayHalves.secondHalfWindow}</span>
                </div>
              </div>
            ) : null}

            {/* Action Buttons: Always clear Sleep Log & Wake Log */}
            <div className="grid grid-cols-2 gap-2">
              {isSleeping ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      playAppleHapticChime();
                      if (onCancelActiveSleep) onCancelActiveSleep();
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-white/80 dark:bg-zinc-900/70 hover:bg-red-50 dark:hover:bg-red-500/15 border border-zinc-200/80 dark:border-zinc-700/80 text-zinc-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playAppleHapticChime();
                      if (onStopSleepAndStartDay) onStopSleepAndStartDay();
                      else onOpenSleepTracker();
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors active:scale-[0.98]"
                  >
                    <Sun className="w-3.5 h-3.5 stroke-[2.2]" />
                    <span>Wake Log</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      playAppleHapticChime();
                      if (onStartSleep) onStartSleep();
                      else onOpenSleepTracker();
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors active:scale-[0.98]"
                  >
                    <Moon className="w-3.5 h-3.5 stroke-[2.2]" />
                    <span>Sleep Log</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playAppleHapticChime();
                      if (onLogAwakeNow) onLogAwakeNow();
                      else onOpenSleepTracker();
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 border border-amber-400/50 text-amber-800 dark:text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
                  >
                    <Sun className="w-3.5 h-3.5 stroke-[2.2]" />
                    <span>Wake Log</span>
                  </button>
                </>
              )}
            </div>

            {dayHalves && !isSleeping && record && onDeleteSleepRecord && (
              <div className="flex items-center justify-between pt-0.5 text-[10px]">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {isToday ? "Logged for today" : `Logged for ${record.date}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playAppleHapticChime();
                    onDeleteSleepRecord(record.date);
                  }}
                  aria-label="Clear sleep log"
                  className="text-zinc-400 hover:text-red-500 flex items-center gap-1 font-medium transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            )}
          </div>
          {/* Notion Lunar Calendar Shortcut */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-yellow-500/10 to-amber-500/10 hover:from-amber-500/15 hover:to-yellow-500/15 border border-amber-200/70 dark:border-amber-900/40 text-left transition-all active:scale-[0.99] group shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center text-sm shadow-sm">
                🌕
              </div>
              <div>
                <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1">
                  <span>Notion Lunar Calendar</span>
                  <span className="text-[10px]">🌓 🐺</span>
                </p>
                <p className="text-[10px] text-amber-700 dark:text-amber-400 font-medium">
                  Kalashtami • Amavasya • Purnima
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
          </button>

          {/* Exam Datesheet */}
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onOpenDatesheet) onOpenDatesheet();
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-blue-500/10 hover:from-blue-500/15 hover:to-indigo-500/15 border border-blue-200/60 dark:border-blue-900/40 text-left transition-all active:scale-[0.99] group shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                <Calendar className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div>
                <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1">
                  <span>Exam Datesheet &amp; Cal</span>
                  <Sparkles className="w-3 h-3 text-amber-500" />
                </p>
                <p className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                  Nov &amp; Dec • Labs • Holidays
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
          </button>
        </div>

        {/* Subtitle / Instruction */}
        <div className="px-4 py-2 bg-zinc-50/60 dark:bg-zinc-900/40 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-zinc-500">
          <span>Weekly Consistency</span>
          <span className="font-medium text-zinc-600 dark:text-zinc-400">
            Streak: {overallStreak}d • Best: {bestStreak}d
          </span>
        </div>

        {/* Stacked Weeks in ONE SINGLE COLUMN (Current & Upcoming first, Old Weeks at really bottom) */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {[...activeAndUpcomingWeeks, ...pastWeeks].map((week, idx) => {
            const isExpanded = Boolean(expandedWeeks[week.weekNumber]);
            const isFirstPastWeek = pastWeeks.length > 0 && idx === activeAndUpcomingWeeks.length;
            return (
              <React.Fragment key={week.weekNumber}>
                {isFirstPastWeek && (
                  <div className="pt-3 pb-1 flex items-center gap-2">
                    <div className="h-px flex-1 bg-zinc-200/80 dark:bg-zinc-800/80" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                      Past Weeks (Old)
                    </span>
                    <div className="h-px flex-1 bg-zinc-200/80 dark:bg-zinc-800/80" />
                  </div>
                )}
                <div
                  className={`rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/30 dark:bg-zinc-900/20 overflow-hidden ${
                    week.endDate < todayDateStr ? "opacity-75" : ""
                  }`}
                >
                {/* Week Header Row */}
                <button
                  type="button"
                  onClick={() => toggleWeek(week.weekNumber)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                    <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      {week.label}
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      ({week.startDate.slice(5)} - {week.endDate.slice(5)})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      role="button"
                      tabIndex={0}
                      title="Copy weekly summary"
                      onClick={(e) => handleCopyWeek(e, week)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") handleCopyWeek(e as unknown as React.MouseEvent, week);
                      }}
                      className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
                    >
                      {copiedWeek === week.weekNumber ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </span>
                    <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                      {week.averageScore}%
                    </span>
                  </div>
                </button>

                {/* Days stacked in ONE SINGLE COLUMN */}
                {isExpanded && (
                  <div className="border-t border-zinc-100 dark:border-zinc-800/80 p-2 space-y-1.5 flex flex-col">
                    {week.days.map((day) => {
                      const examEvent = getExamEventOnDate(day.date);
                      return (
                        <CircularRing
                          key={day.date}
                          dayName={day.dayName}
                          dayOfMonth={day.dayOfMonth}
                          score={day.score}
                          isSelected={selectedDate === day.date}
                          isToday={day.isToday}
                          dateString={day.date}
                          horizontalRow={true}
                          examBadge={examEvent ? examEvent.code : undefined}
                          examType={examEvent ? examEvent.type : undefined}
                          onClick={() => {
                            onSelectDate(day.date);
                            onClose();
                          }}
                        />
                      );
                    })}
                  </div>
                )}
                </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onOpenDatesheet) onOpenDatesheet();
            }}
            className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline"
          >
            <Calendar className="w-3 h-3" />
            <span>Open Datesheet</span>
          </button>

          {onResetAllData && (
            <button
              type="button"
              onClick={onResetAllData}
              title="Reset progress to zero"
              className="text-[11px] text-zinc-400 hover:text-red-500 dark:hover:text-red-400 flex items-center gap-1 transition-colors px-2 py-1 rounded-lg"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
