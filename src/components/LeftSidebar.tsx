"use client";

import React, { useState } from "react";
import { X, ChevronDown, ChevronRight, Flame, Settings as SettingsIcon, RotateCcw } from "lucide-react";
import { DailyTrackingRecord } from "@/types/tracker";
import { buildWeeklyHistory, calculateStreak } from "@/lib/scoring";
import { CircularRing } from "@/components/CircularRing";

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
  onResetAllData?: () => void;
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
  onResetAllData
}) => {
  // Generate 6 weeks (42 days) covering past & upcoming future weeks
  const weeks = buildWeeklyHistory(dailyRecords, startDate, todayDateStr, 6);
  const overallStreak = calculateStreak(dailyRecords, todayDateStr);

  // Expanded weeks state (default expand week 1, 2, 3)
  const [expandedWeeks, setExpandedWeeks] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: false,
    5: false,
    6: false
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
        className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 max-w-[85vw] bg-white dark:bg-[#121214] border-r border-zinc-200/80 dark:border-zinc-800/80 shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Drawer Header with Title, Settings Symbol & Close Button */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
          <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Schedule &amp; Calendar
          </span>

          <div className="flex items-center gap-1.5">
            {/* Setting symbol only here in the left segment */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              title="Open Settings & Details"
              aria-label="Open Settings"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
            >
              <SettingsIcon className="w-4 h-4 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
            >
              <X className="w-4 h-4 stroke-[2]" />
            </button>
          </div>
        </div>

        {/* Subtitle / Instruction */}
        <div className="px-4 py-2.5 bg-zinc-50/60 dark:bg-zinc-900/40 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-zinc-500">
          <span>Weekly Consistency</span>
          <span className="font-medium text-zinc-600 dark:text-zinc-400">Past &amp; Future Goals</span>
        </div>

        {/* Stacked Weeks in ONE SINGLE COLUMN */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {weeks.map((week) => {
            const isExpanded = Boolean(expandedWeeks[week.weekNumber]);
            return (
              <div
                key={week.weekNumber}
                className="rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/30 dark:bg-zinc-900/20 overflow-hidden"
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

                  <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                    {week.averageScore}%
                  </span>
                </button>

                {/* Days stacked in ONE SINGLE COLUMN */}
                {isExpanded && (
                  <div className="border-t border-zinc-100 dark:border-zinc-800/80 p-2 space-y-1.5 flex flex-col">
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
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Drawer Footer: Overall Streak & Reset Option */}
        <div className="p-3.5 border-t border-zinc-100 dark:border-zinc-800 bg-white dark:bg-[#121214] space-y-2">
          <div className="w-full py-2 px-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/40 flex items-center justify-center gap-2 text-xs font-semibold text-blue-900 dark:text-blue-200 shadow-sm">
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
            <span>Overall Streak: {overallStreak} Days</span>
          </div>

          {onResetAllData && (
            <button
              type="button"
              onClick={onResetAllData}
              className="w-full py-1.5 text-[11px] text-zinc-400 hover:text-red-500 transition-colors flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset all tracking to zero</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
