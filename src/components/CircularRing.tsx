"use client";

import React from "react";
import { getLunarObservance } from "@/data/lunarCalendar";

interface CircularRingProps {
  dayName: string; // "Mon", "Tue"
  dayOfMonth: number | string; // 28, 29, "01"
  score: number; // 0 to 100
  isSelected?: boolean;
  isToday?: boolean;
  size?: number; // default 56
  strokeWidth?: number; // default 4
  onClick?: () => void;
  showLabels?: boolean;
  horizontalRow?: boolean;
  dateString?: string;
  examBadge?: string;
  examType?: "midterm" | "lab" | "holiday" | "final";
}

export const CircularRing: React.FC<CircularRingProps> = ({
  dayName,
  dayOfMonth,
  score,
  isSelected = false,
  isToday = false,
  size = 56,
  strokeWidth = 4,
  onClick,
  showLabels = true,
  horizontalRow = false,
  dateString,
  examBadge,
  examType
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, score));
  const offset = circumference - (clampedScore / 100) * circumference;

  let arcColor = "#1e3a8a"; // default deep navy
  let textColor = "text-blue-900 dark:text-blue-300";

  if (clampedScore >= 80) {
    arcColor = "#1e3a8a";
    textColor = "text-slate-800 dark:text-slate-200";
  } else if (clampedScore >= 60) {
    arcColor = "#10b981";
    textColor = "text-emerald-600 dark:text-emerald-400";
  } else if (clampedScore >= 40) {
    arcColor = "#6366f1";
    textColor = "text-indigo-600 dark:text-indigo-400";
  } else if (clampedScore > 0) {
    arcColor = "#f97316";
    textColor = "text-orange-600 dark:text-orange-400";
  } else {
    arcColor = "transparent";
    textColor = "text-zinc-400 dark:text-zinc-500";
  }

  const paddedDay = typeof dayOfMonth === "number" ? String(dayOfMonth).padStart(2, "0") : dayOfMonth;

  let examBadgeClass = "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300";
  if (examType === "midterm") {
    examBadgeClass = "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300";
  } else if (examType === "final") {
    examBadgeClass = "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300";
  } else if (examType === "lab") {
    examBadgeClass = "bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300";
  } else if (examType === "holiday") {
    examBadgeClass = "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300";
  }

  const ringGraphic = (
    <div className="relative flex items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-zinc-200 dark:text-zinc-800 fill-none"
        />
        {clampedScore > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={arcColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="fill-none transition-all duration-500 ease-out"
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-semibold text-sm tracking-tight text-zinc-800 dark:text-zinc-100">
        {paddedDay}
      </span>
    </div>
  );

  // If horizontalRow is requested:
  if (horizontalRow) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full p-2.5 rounded-2xl flex items-center justify-between text-left transition-all ${
          isSelected
            ? "bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 shadow-sm"
            : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04] border border-transparent"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {ringGraphic}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {dayName}, {paddedDay}
              </span>
              {isToday && (
                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                  Today
                </span>
              )}
              {examBadge && (
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md ${examBadgeClass}`}>
                  {examBadge}
                </span>
              )}
              {dateString && getLunarObservance(dateString) && (
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${getLunarObservance(dateString)?.bgColor} ${getLunarObservance(dateString)?.textColor} ${getLunarObservance(dateString)?.borderColor}`}>
                  {getLunarObservance(dateString)?.symbols.join(" ")} {getLunarObservance(dateString)?.observance}
                </span>
              )}
            </div>
            {dateString && (
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 block truncate">
                {dateString}
              </span>
            )}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <span className={`text-xs font-bold font-mono ${textColor}`}>
            {clampedScore > 0 ? `${clampedScore}%` : "—"}
          </span>
        </div>
      </button>
    );
  }

  // Vertical card style
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all ${
        isSelected
          ? "bg-blue-50 dark:bg-blue-950/50 ring-2 ring-blue-500/40 scale-105"
          : "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
      }`}
    >
      {showLabels && (
        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
          {dayName}
        </span>
      )}
      {ringGraphic}
      {examBadge && (
        <span className={`text-[9px] font-bold px-1 rounded mt-0.5 ${examBadgeClass}`}>
          {examBadge}
        </span>
      )}
      {showLabels && (
        <span className={`text-xs font-semibold font-mono mt-1 ${textColor}`}>
          {clampedScore > 0 ? `${clampedScore}%` : "0%"}
        </span>
      )}
    </button>
  );
};
