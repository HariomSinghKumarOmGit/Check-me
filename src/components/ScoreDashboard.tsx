"use client";

import React from "react";
import { Award, Zap, Activity, Info } from "lucide-react";
import { DailyScoreBreakdown, WeeklyScoreSummary } from "@/types/tracker";

interface ScoreDashboardProps {
  dailyScore: DailyScoreBreakdown;
  weeklySummary: WeeklyScoreSummary;
}

export const ScoreDashboard: React.FC<ScoreDashboardProps> = ({ dailyScore, weeklySummary }) => {
  return (
    <div className="clean-card rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Top Header & Daily Total */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b clean-border">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Daily Goal Completion
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold border clean-border">
              {dailyScore.tierLabel}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-zinc-100 tracking-tight mt-0.5 font-mono">
            {Math.round(dailyScore.totalScore)}% <span className="text-xs text-zinc-400 font-sans font-normal">/ 100% target</span>
          </h2>
        </div>

        {/* Minimalist Feedback Status */}
        <div className="text-right sm:max-w-xs">
          <div className="text-xs text-zinc-600 dark:text-zinc-400 leading-snug">
            {dailyScore.feedback}
          </div>
        </div>
      </div>

      {/* The Exact 3-Part Scientific Weightage (40% + 40% + 20%) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Component 1: Sitting Focus (40% Weight) */}
        <div className="clean-subtle p-3 rounded-lg border clean-border space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Sitting Focus Time</span>
            <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{dailyScore.sittingScore} / 40 pts</span>
          </div>
          <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-500"
              style={{ width: `${(dailyScore.sittingScore / 40) * 100}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[10px] text-zinc-400 font-mono">
            <span>4h–6h goal</span>
            <span className="text-zinc-700 dark:text-zinc-300 font-bold">{dailyScore.sittingHours}h logged</span>
          </div>
        </div>

        {/* Component 2: Parallel Sprints (40% Weight: 20% ML + 20% Rust) */}
        <div className="clean-subtle p-3 rounded-lg border clean-border space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Parallel Studies (20+20)</span>
            <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{dailyScore.mainStudyScore} / 40 pts</span>
          </div>
          <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-500"
              style={{ width: `${(dailyScore.mainStudyScore / 40) * 100}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[10px] text-zinc-400 font-mono">
            <span>ML: {dailyScore.mlDone ? "✓ 20p" : "0p"}</span>
            <span>Rust: {dailyScore.rustDone ? "✓ 20p" : "0p"}</span>
          </div>
        </div>

        {/* Component 3: Gym, College & 2L Water (20% Weight) */}
        <div className="clean-subtle p-3 rounded-lg border clean-border space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Secondary (Col+Gym+2L)</span>
            <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{dailyScore.secondaryScore} / 20 pts</span>
          </div>
          <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-500"
              style={{ width: `${(dailyScore.secondaryScore / 20) * 100}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[10px] text-zinc-400 font-mono">
            <span>College: {dailyScore.collegeScore}p</span>
            <span>Water: {dailyScore.waterScore}p</span>
            <span>Gym: {dailyScore.gymScore}p</span>
          </div>
        </div>
      </div>
    </div>
  );
};
