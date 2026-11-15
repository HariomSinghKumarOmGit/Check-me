"use client";

import React from "react";
import { Calendar, ChevronRight, CheckCircle2, Circle, AlertCircle, TrendingUp, BarChart2 } from "lucide-react";
import { DailyTrackingRecord, WeeklyScoreSummary } from "@/types/tracker";
import { calculateDailyScore } from "@/lib/scoring";
import { getTodayDateString } from "@/lib/storage";

interface SidebarWeeklyProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  dailyRecords: Record<string, DailyTrackingRecord>;
  weeklySummary: WeeklyScoreSummary;
}

export const SidebarWeekly: React.FC<SidebarWeeklyProps> = ({
  selectedDate,
  onSelectDate,
  dailyRecords,
  weeklySummary
}) => {
  const today = getTodayDateString();

  // Generate current week dates (Monday through Sunday) around target or current date
  const baseDate = new Date(selectedDate);
  // Get Monday of current week
  const dayOfWeek = baseDate.getDay(); // 0 is Sunday, 1 is Monday
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(baseDate);
  monday.setDate(baseDate.getDate() + diffToMonday);

  const weekDays = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = d.toISOString().split("T")[0];
    const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
    const dayFullName = d.toLocaleDateString("en-US", { weekday: "long" });
    const dayNumber = d.getDate();
    const monthShort = d.toLocaleDateString("en-US", { month: "short" });

    const rec = dailyRecords[dateStr] || {
      date: dateStr,
      sittingMinutes: 0,
      mlCompleted: false,
      mlDayNumber: 0,
      rustCompleted: false,
      rustDayNumber: 0,
      collegeStudyMinutes: 0,
      gymCompleted: false,
      waterMl: 0
    };

    const score = calculateDailyScore(rec);
    const isSelected = dateStr === selectedDate;
    const isToday = dateStr === today;

    return {
      dateStr,
      dayName,
      dayFullName,
      dayNumber,
      monthShort,
      rec,
      score,
      isSelected,
      isToday
    };
  });

  return (
    <aside className="w-full lg:w-64 flex-shrink-0 space-y-4">
      {/* 1. Week Navigator Rail */}
      <div className="clean-card rounded-xl p-3.5 shadow-sm">
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b clean-border">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Weekly Schedule
            </span>
          </div>
          <button
            onClick={() => onSelectDate(today)}
            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-300 dark:hover:bg-zinc-700 transition"
          >
            Today
          </button>
        </div>

        {/* Monday through Sunday day pills */}
        <div className="space-y-1">
          {weekDays.map((item) => (
            <button
              key={item.dateStr}
              onClick={() => onSelectDate(item.dateStr)}
              className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs transition border ${
                item.isSelected
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-semibold border-zinc-900 dark:border-zinc-100 shadow-sm"
                  : "border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    item.isToday
                      ? "bg-emerald-500 animate-pulse"
                      : item.score.totalScore >= 70
                      ? "bg-zinc-400 dark:bg-zinc-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                />
                <div>
                  <div className="font-mono text-xs flex items-center gap-1">
                    <span>{item.dayFullName}</span>
                    {item.isToday && (
                      <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-sans">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] opacity-70 font-mono">
                    {item.monthShort} {item.dayNumber}
                  </div>
                </div>
              </div>

              <div className="text-right font-mono">
                <div className="text-xs font-bold">
                  {Math.round(item.score.totalScore)}%
                </div>
                <div className="text-[9px] opacity-70">
                  {item.score.sittingHours}h sit
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Discipline Index & Weekly Diagnostic */}
      <div className="clean-card rounded-xl p-3.5 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
            Discipline Index
          </span>
          <span className="text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100">
            {weeklySummary.averageScore}%
          </span>
        </div>

        {/* Minimal Progress Bar */}
        <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
          <div
            className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-500"
            style={{ width: `${weeklySummary.averageScore}%` }}
          />
        </div>

        <div className="pt-1 text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed font-sans">
          {weeklySummary.averageScore >= 70 ? (
            <span>
              <strong>Fabulous discipline.</strong> Consistent sitting focus and parallel syllabus completion.
            </span>
          ) : weeklySummary.averageScore >= 50 ? (
            <span>
              <strong>Good progress.</strong> Meeting core baseline, push sitting hours past 4h for peak score.
            </span>
          ) : (
            <span>
              <strong>Needs focus.</strong> Under 50% weekly average. Lock in daily deep sitting sessions.
            </span>
          )}
        </div>

        {/* Minimalist Key Metrics */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t clean-border text-[10px] font-mono">
          <div>
            <span className="text-zinc-400 block">Total Focus</span>
            <span className="text-zinc-900 dark:text-zinc-100 font-bold">{weeklySummary.totalSittingHours} hrs</span>
          </div>
          <div>
            <span className="text-zinc-400 block">Hydration</span>
            <span className="text-zinc-900 dark:text-zinc-100 font-bold">{weeklySummary.waterLitresDrank} L</span>
          </div>
          <div>
            <span className="text-zinc-400 block">ML Days</span>
            <span className="text-zinc-900 dark:text-zinc-100 font-bold">{weeklySummary.mlDaysCompleted} / 7</span>
          </div>
          <div>
            <span className="text-zinc-400 block">Rust Days</span>
            <span className="text-zinc-900 dark:text-zinc-100 font-bold">{weeklySummary.rustDaysCompleted} / 7</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
