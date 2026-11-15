"use client";

import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Check,
  Flame,
  BookOpen,
  Sparkles,
  Clock,
  ArrowRight,
  Edit3,
  CheckCircle2,
  X,
  Droplets,
  Dumbbell
} from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord } from "@/types/tracker";
import { calculateDailyScore, getMoonWolfTier } from "@/lib/scoring";
import { getTodayDateString, createDefaultRecord, formatNiceDate } from "@/lib/storage";
import { getMLPlanForDay, getRustPlanForDay } from "@/data/syllabus";
import { playAppleHapticChime } from "@/lib/notifications";

interface InteractiveNotionCalendarProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  dailyRecords: Record<string, DailyTrackingRecord>;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  startDate?: string;
  onCloseSettings?: () => void;
}

export const InteractiveNotionCalendar: React.FC<InteractiveNotionCalendarProps> = ({
  selectedDate,
  onSelectDate,
  dailyRecords,
  onUpdateRecord,
  startDate = "2026-11-16",
  onCloseSettings
}) => {
  const todayStr = getTodayDateString();

  // Selected viewing month/year (defaults to November 2026 or selectedDate month)
  const [currentYear, setCurrentYear] = useState<number>(() => {
    const parts = selectedDate.split("-");
    return parts[0] ? Number(parts[0]) : 2026;
  });
  const [currentMonth, setCurrentMonth] = useState<number>(() => {
    const parts = selectedDate.split("-");
    return parts[1] ? Number(parts[1]) - 1 : 10; // 10 = Nov
  });

  // Active inspected date (defaults to selectedDate)
  const [inspectedDate, setInspectedDate] = useState<string>(selectedDate);

  // Month navigation
  const handlePrevMonth = () => {
    playAppleHapticChime();
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    playAppleHapticChime();
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    playAppleHapticChime();
    const [y, m] = todayStr.split("-").map(Number);
    setCurrentYear(y);
    setCurrentMonth(m - 1);
    setInspectedDate(todayStr);
    onSelectDate(todayStr);
  };

  // Generate 7-day grid cells aligned to Monday
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
  const numDays = lastDayOfMonth.getDate();
  const startOffset = firstDayOfMonth.getDay() === 0 ? 6 : firstDayOfMonth.getDay() - 1;

  const cells = [];
  const prevMonthLastDay = new Date(currentYear, currentMonth, 0).getDate();

  // Prev month padding
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = prevMonthLastDay - i;
    const prevDate = new Date(currentYear, currentMonth - 1, d);
    const dateStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ dayNumber: d, dateStr, isCurrentMonth: false });
  }

  // Current month days
  for (let d = 1; d <= numDays; d++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ dayNumber: d, dateStr, isCurrentMonth: true });
  }

  // Next month padding
  const totalCells = cells.length;
  const remaining = (7 - (totalCells % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    const nextDate = new Date(currentYear, currentMonth + 1, d);
    const dateStr = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ dayNumber: d, dateStr, isCurrentMonth: false });
  }

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const dayHeaders = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Record for the currently inspected date
  const inspectedRecord =
    dailyRecords[inspectedDate] || createDefaultRecord(inspectedDate, startDate);
  const inspectedScore = calculateDailyScore(inspectedRecord).totalScore;
  const inspectedTier = getMoonWolfTier(inspectedScore);
  const inspectedMLPlan = getMLPlanForDay(inspectedRecord.mlDayNumber || 1);
  const inspectedRustPlan = getRustPlanForDay(inspectedRecord.rustDayNumber || 1);

  // Confetti helper
  const triggerConfetti = () => {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
      colors: ["#3b82f6", "#10b981", "#f59e0b", "#6366f1"]
    });
  };

  // Inline toggle handlers for the inspected date
  const handleToggleInspectedML = () => {
    playAppleHapticChime();
    const next = !inspectedRecord.mlCompleted;
    if (next) triggerConfetti();
    if (inspectedDate === selectedDate) {
      onUpdateRecord({ mlCompleted: next });
    } else {
      onSelectDate(inspectedDate);
      setTimeout(() => onUpdateRecord({ mlCompleted: next }), 50);
    }
  };

  const handleToggleInspectedRust = () => {
    playAppleHapticChime();
    const next = !inspectedRecord.rustCompleted;
    if (next) triggerConfetti();
    if (inspectedDate === selectedDate) {
      onUpdateRecord({ rustCompleted: next });
    } else {
      onSelectDate(inspectedDate);
      setTimeout(() => onUpdateRecord({ rustCompleted: next }), 50);
    }
  };

  const handleToggleInspectedGym = () => {
    playAppleHapticChime();
    const next = !inspectedRecord.gymCompleted;
    if (next) triggerConfetti();
    if (inspectedDate === selectedDate) {
      onUpdateRecord({ gymCompleted: next });
    } else {
      onSelectDate(inspectedDate);
      setTimeout(() => onUpdateRecord({ gymCompleted: next }), 50);
    }
  };

  const handleCycleInspectedWater = () => {
    playAppleHapticChime();
    const cur = inspectedRecord.waterBottles || 0;
    const next = cur >= 4 ? 0 : cur + 1;
    if (next === 4) triggerConfetti();
    if (inspectedDate === selectedDate) {
      onUpdateRecord({ waterBottles: next });
    } else {
      onSelectDate(inspectedDate);
      setTimeout(() => onUpdateRecord({ waterBottles: next }), 50);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Header Toolbar (Like Notion / Google Calendar) */}
      <div className="bg-white dark:bg-[#18181b] rounded-2xl p-4 border border-zinc-200/80 dark:border-zinc-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <CalendarIcon className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
                {monthNames[currentMonth]} {currentYear}
              </h3>
              <p className="text-[11px] text-zinc-400">
                Notion-style Interactive Consistency Calendar
              </p>
            </div>
          </div>

          {/* Month Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleJumpToToday}
              className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 transition-colors"
            >
              Today
            </button>
            <div className="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/80 overflow-hidden">
              <button
                type="button"
                onClick={handlePrevMonth}
                title="Previous Month"
                className="w-7 h-7 flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                title="Next Month"
                className="w-7 h-7 flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 2. Moon & Wolf Symbol Legend Banner */}
        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-1 flex-wrap text-[11px]">
          <span className="font-semibold text-zinc-500 dark:text-zinc-400">Tiers:</span>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
              <span>🐺</span>
              <span>Apex Wolf (100%)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-yellow-600 dark:text-yellow-400 font-medium">
              <span>🌕</span>
              <span>Full Moon (70–99%)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
              <span>🌓</span>
              <span>Half Moon (35–69%)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-400 font-medium">
              <span>🌑</span>
              <span>New Moon (&lt;35%)</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. Notion / Google Calendar Grid */}
      <div className="bg-white dark:bg-[#18181b] rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm overflow-hidden">
        {/* Day of Week Headers */}
        <div className="grid grid-cols-7 border-b border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 text-center">
          {dayHeaders.map((dh) => (
            <div
              key={dh}
              className="py-2 text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider"
            >
              {dh}
            </div>
          ))}
        </div>

        {/* Calendar Day Cells */}
        <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-zinc-200/60 dark:divide-zinc-800/60 border-b border-zinc-200/80 dark:border-zinc-800">
          {cells.map((cell) => {
            const isToday = cell.dateStr === todayStr;
            const isInspected = cell.dateStr === inspectedDate;
            const isSelected = cell.dateStr === selectedDate;
            const rec = dailyRecords[cell.dateStr] || createDefaultRecord(cell.dateStr, startDate);
            const scoreResult = calculateDailyScore(rec);
            const score = scoreResult.totalScore;
            const tier = getMoonWolfTier(score);

            const hasNotes = Boolean(rec.syllabusNotes || rec.sittingNotes);
            const hasActivity =
              rec.mlCompleted || rec.rustCompleted || rec.gymCompleted || (rec.waterBottles || 0) > 0;

            return (
              <div
                key={cell.dateStr}
                onClick={() => {
                  playAppleHapticChime();
                  setInspectedDate(cell.dateStr);
                  onSelectDate(cell.dateStr);
                }}
                className={`min-h-[72px] sm:min-h-[84px] p-1.5 sm:p-2 cursor-pointer transition-all flex flex-col justify-between ${
                  isInspected
                    ? "bg-blue-50/90 dark:bg-blue-950/40 ring-2 ring-blue-500/80 z-10"
                    : isToday
                    ? "bg-amber-50/40 dark:bg-amber-950/20"
                    : cell.isCurrentMonth
                    ? "bg-white dark:bg-[#18181b] hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                    : "bg-zinc-50/40 dark:bg-zinc-900/20 text-zinc-400 opacity-50"
                }`}
              >
                {/* Cell Header: Day Number + Moon/Wolf Symbol */}
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold leading-none ${
                      isToday
                        ? "w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center font-mono shadow-sm"
                        : cell.isCurrentMonth
                        ? "text-zinc-800 dark:text-zinc-200"
                        : "text-zinc-400"
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  {/* Moon / Wolf Symbol badge */}
                  <span
                    className="text-xs sm:text-sm select-none"
                    title={`${tier.name}: ${score}% score`}
                  >
                    {tier.symbol}
                  </span>
                </div>

                {/* Notion-style mini event chips */}
                <div className="space-y-0.5 mt-1 min-w-0">
                  {score > 0 ? (
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[9px] font-mono font-bold px-1 py-0.2 rounded ${
                          score >= 100
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
                            : score >= 70
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300"
                            : "bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300"
                        }`}
                      >
                        {score}%
                      </span>
                      {hasNotes && (
                        <span className="text-[9px] text-zinc-400" title="Has Notes">
                          📝
                        </span>
                      )}
                    </div>
                  ) : hasNotes ? (
                    <span className="text-[9px] text-zinc-400" title="Notes Logged">
                      📝 Note
                    </span>
                  ) : null}

                  {/* Tiny status dots */}
                  <div className="flex items-center gap-1 pt-0.5">
                    {rec.mlCompleted && (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600" title="ML Done" />
                    )}
                    {rec.rustCompleted && (
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" title="Rust Done" />
                    )}
                    {rec.gymCompleted && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Gym Done" />
                    )}
                  </div>
                </div>

                {/* Sub-label for Today or Selected */}
                <div className="text-[8px] text-right text-zinc-400 pt-0.5 font-mono">
                  {isSelected && <span className="text-blue-600 font-bold">● Active</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Interactive Notion Day Inspector & Editor */}
      <div className="bg-white dark:bg-[#18181b] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-zinc-800 shadow-sm space-y-4">
        {/* Inspector Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800/80 pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1.5 ${inspectedTier.bgClass}`}
              >
                <span className="text-sm">{inspectedTier.symbol}</span>
                <span>{inspectedTier.name}</span>
                <span className="font-mono">({inspectedScore}%)</span>
              </span>

              <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                Day {inspectedRecord.mlDayNumber || 1} of 20
              </span>
            </div>

            <h4 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
              {formatNiceDate(inspectedDate)}
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Click checkboxes or edit notes directly below to update this date!
            </p>
          </div>

          {/* Button to make this date the active screen */}
          {onCloseSettings && (
            <button
              type="button"
              onClick={() => {
                onSelectDate(inspectedDate);
                onCloseSettings();
              }}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 shadow-sm transition-colors flex-shrink-0"
            >
              <span>View in App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick Interactive Toggles for Inspected Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {/* ML Toggle */}
          <div
            onClick={handleToggleInspectedML}
            className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
              inspectedRecord.mlCompleted
                ? "bg-blue-50/90 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900 text-blue-950 dark:text-blue-100"
                : "bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 ${
                  inspectedRecord.mlCompleted
                    ? "bg-blue-600 text-white"
                    : "border-2 border-zinc-300 dark:border-zinc-600"
                }`}
              >
                {inspectedRecord.mlCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
              <div className="min-w-0">
                <span className="font-semibold block truncate">
                  ML: Video {inspectedMLPlan?.startVid}-{inspectedMLPlan?.endVid}
                </span>
                <span className="text-[10px] text-zinc-400 block truncate">
                  {inspectedMLPlan?.topics}
                </span>
              </div>
            </div>
          </div>

          {/* Rust Toggle */}
          <div
            onClick={handleToggleInspectedRust}
            className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
              inspectedRecord.rustCompleted
                ? "bg-blue-50/90 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900 text-blue-950 dark:text-blue-100"
                : "bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 ${
                  inspectedRecord.rustCompleted
                    ? "bg-blue-600 text-white"
                    : "border-2 border-zinc-300 dark:border-zinc-600"
                }`}
              >
                {inspectedRecord.rustCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
              <div className="min-w-0">
                <span className="font-semibold block truncate">
                  Rust Systems (Day {inspectedRecord.rustDayNumber || 1})
                </span>
                <span className="text-[10px] text-zinc-400 block truncate">
                  {inspectedRustPlan?.summary}
                </span>
              </div>
            </div>
          </div>

          {/* Gym Toggle */}
          <div
            onClick={handleToggleInspectedGym}
            className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
              inspectedRecord.gymCompleted
                ? "bg-blue-50/90 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900 text-blue-950 dark:text-blue-100"
                : "bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 ${
                  inspectedRecord.gymCompleted
                    ? "bg-blue-600 text-white"
                    : "border-2 border-zinc-300 dark:border-zinc-600"
                }`}
              >
                {inspectedRecord.gymCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
              <div className="min-w-0">
                <span className="font-semibold block truncate">Go to Gym</span>
                <span className="text-[10px] text-zinc-400 block truncate">Upper Body &amp; Cardio</span>
              </div>
            </div>
          </div>

          {/* Water Bottle Cycle */}
          <div
            onClick={handleCycleInspectedWater}
            className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
              (inspectedRecord.waterBottles || 0) >= 4
                ? "bg-blue-50/90 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900 text-blue-950 dark:text-blue-100"
                : "bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Droplets className="w-4 h-4 text-blue-500 flex-shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold block truncate">Drink 2L Water</span>
                <span className="text-[10px] text-zinc-400 block truncate">
                  {inspectedRecord.waterBottles || 0}/4 bottles (Tap +1)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Notion-style Notes Editor for Inspected Date */}
        <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
          <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
            <Edit3 className="w-3.5 h-3.5 text-blue-500" />
            <span>Notion Notes &amp; Learning Log ({formatNiceDate(inspectedDate)})</span>
          </label>
          <textarea
            rows={2}
            value={inspectedRecord.syllabusNotes || ""}
            onChange={(e) => {
              const val = e.target.value;
              if (inspectedDate === selectedDate) {
                onUpdateRecord({ syllabusNotes: val });
              } else {
                onSelectDate(inspectedDate);
                setTimeout(() => onUpdateRecord({ syllabusNotes: val }), 50);
              }
            }}
            placeholder="Type your notes, achievements, or what you plan for this date..."
            className="w-full text-xs rounded-xl bg-zinc-50/80 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
          />
        </div>
      </div>
    </div>
  );
};
