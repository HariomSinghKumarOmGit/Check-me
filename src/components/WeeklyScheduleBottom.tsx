"use client";

import React from "react";
import { Check, X, Minus, Activity, ArrowUpRight, Zap, Target } from "lucide-react";
import { DailyTrackingRecord, WeeklyScoreSummary } from "@/types/tracker";
import { calculateDailyScore, isBeforeDec1 } from "@/lib/scoring";
import { getTodayDateString } from "@/lib/storage";

interface WeeklyScheduleBottomProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  dailyRecords: Record<string, DailyTrackingRecord>;
  weeklySummary: WeeklyScoreSummary;
}

export const WeeklyScheduleBottom: React.FC<WeeklyScheduleBottomProps> = ({
  selectedDate,
  onSelectDate,
  dailyRecords,
  weeklySummary
}) => {
  const today = getTodayDateString();

  // Generate current week dates (Monday through Sunday) around selected date
  const baseDate = new Date(selectedDate);
  const dayOfWeek = baseDate.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(baseDate);
  monday.setDate(baseDate.getDate() + diffToMonday);

  const weekDays = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = d.toISOString().split("T")[0];
    const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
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
    const isToday = dateStr === today;
    const isSelected = dateStr === selectedDate;
    const beforeDec1 = isBeforeDec1(dateStr);

    return {
      dateStr,
      dayName,
      dayNumber,
      monthShort,
      rec,
      score,
      isToday,
      isSelected,
      beforeDec1
    };
  });

  const completedDaysCount = weekDays.filter(w => w.score.totalScore >= 50).length;
  const projectedWeeklyPercent = Math.min(100, Math.round((weekDays.reduce((acc, curr) => acc + curr.score.totalScore, 0) / (7 * 100)) * 100));

  // Determine diagnostic analysis
  let diagnosticLabel = "Low Output (Lazy / Stalled)";
  let diagnosticDescription = "Significant downtime detected. Focus sitting hours and syllabus completion are trailing.";
  if (weeklySummary.averageScore >= 98) {
    diagnosticLabel = "100% Extreme Peak Output";
    diagnosticDescription = "Outstanding work ethic. Zero procrastination across focus sessions and dual parallel tracks.";
  } else if (weeklySummary.averageScore >= 70) {
    diagnosticLabel = "Fabulous Consistency";
    diagnosticDescription = "Very high discipline. Daily sitting targets are consistently hitting 4–6 hours.";
  } else if (weeklySummary.averageScore >= 50) {
    diagnosticLabel = "Solid & Steady";
    diagnosticDescription = "Good baseline maintained. Add 1 extra hour of sitting focus to break into the Fabulous tier.";
  }

  return (
    <section className="clean-card rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Header and Weekly Trajectory */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b clean-border">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Weekly Schedule & Audit Matrix
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold border clean-border">
              {completedDaysCount} / 7 Days On Target
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
            Weekly Completion Trajectory: {projectedWeeklyPercent}%
          </h3>
        </div>

        {/* Diagnostic Assessment Pill */}
        <div className="flex items-center gap-2 bg-zinc-50 dark:bg-zinc-900 border clean-border px-3 py-1.5 rounded-lg text-xs font-mono">
          <Activity className="w-3.5 h-3.5 text-zinc-500" />
          <span className="text-zinc-500">Diagnostic:</span>
          <span className="font-bold text-zinc-900 dark:text-zinc-100">{diagnosticLabel}</span>
        </div>
      </div>

      {/* Mobile-First Responsive Weekly Checks Table */}
      <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
        <table className="w-full text-left text-xs font-mono border-collapse min-w-[620px]">
          <thead>
            <tr className="border-b clean-border text-zinc-400 uppercase text-[10px]">
              <th className="py-2 px-2 font-semibold">Day</th>
              <th className="py-2 px-2 font-semibold">Sitting Focus (40%)</th>
              <th className="py-2 px-2 font-semibold">CampusX ML (20%)</th>
              <th className="py-2 px-2 font-semibold">Rust Systems (20%)</th>
              <th className="py-2 px-2 font-semibold">College 1h (10%)</th>
              <th className="py-2 px-2 font-semibold">Water (5%)</th>
              <th className="py-2 px-2 font-semibold">Gym (5%)</th>
              <th className="py-2 px-2 font-semibold text-right">Score</th>
            </tr>
          </thead>
          <tbody className="divide-y clean-border">
            {weekDays.map((item) => (
              <tr
                key={item.dateStr}
                onClick={() => onSelectDate(item.dateStr)}
                className={`cursor-pointer transition hover:bg-zinc-100/60 dark:hover:bg-zinc-900/60 ${
                  item.isSelected
                    ? "bg-zinc-100 dark:bg-zinc-900 font-semibold"
                    : ""
                }`}
              >
                {/* Day Name & Date */}
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">{item.dayName}</span>
                    <span className="text-[10px] text-zinc-400">{item.dayNumber} {item.monthShort}</span>
                    {item.isToday && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Today" />
                    )}
                  </div>
                </td>

                {/* Sitting Focus (4-6h) */}
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-1">
                    <span className={item.rec.sittingMinutes >= 240 ? "text-zinc-900 dark:text-zinc-100 font-bold" : "text-zinc-400"}>
                      {item.score.sittingHours}h
                    </span>
                    {item.rec.sittingMinutes >= 360 ? (
                      <span className="text-[9px] px-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">6h+</span>
                    ) : item.rec.sittingMinutes >= 240 ? (
                      <span className="text-[9px] text-zinc-400">base</span>
                    ) : null}
                  </div>
                </td>

                {/* ML Track */}
                <td className="py-2.5 px-2">
                  {item.rec.mlCompleted ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                      <Check className="w-3.5 h-3.5" /> Done
                    </span>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>

                {/* Rust Track */}
                <td className="py-2.5 px-2">
                  {item.rec.rustCompleted ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                      <Check className="w-3.5 h-3.5" /> Done
                    </span>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>

                {/* College 1h */}
                <td className="py-2.5 px-2">
                  {item.rec.collegeStudyMinutes >= 60 ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓ 1h</span>
                  ) : item.beforeDec1 && item.rec.collegeSkipped ? (
                    <span className="text-zinc-400 text-[10px]">Skip (Credit)</span>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>

                {/* Water 2L */}
                <td className="py-2.5 px-2">
                  <span className={item.rec.waterMl >= 2000 ? "text-zinc-900 dark:text-zinc-100 font-bold" : "text-zinc-400"}>
                    {(item.rec.waterMl / 1000).toFixed(1)}L
                  </span>
                </td>

                {/* Gym */}
                <td className="py-2.5 px-2">
                  {item.beforeDec1 ? (
                    <span className="text-zinc-400 text-[10px]">Auto (Dec 1)</span>
                  ) : item.rec.gymCompleted ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Done</span>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>

                {/* Daily Total Score */}
                <td className="py-2.5 px-2 text-right">
                  <span
                    className={`font-bold px-1.5 py-0.5 rounded text-xs ${
                      item.score.totalScore >= 70
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                        : item.score.totalScore >= 50
                        ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                        : "text-zinc-400"
                    }`}
                  >
                    {Math.round(item.score.totalScore)}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Scientific Discipline Diagnostic Note */}
      <div className="pt-2 text-xs text-zinc-500 font-sans border-t clean-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p>
          <strong className="text-zinc-900 dark:text-zinc-200">Overall Diagnostic:</strong> {diagnosticDescription}
        </p>
        <span className="text-[11px] font-mono text-zinc-400 flex-shrink-0">
          Target Tiers: &gt;50% Good &bull; &gt;70% Fabulous &bull; 100% Extreme
        </span>
      </div>
    </section>
  );
};
