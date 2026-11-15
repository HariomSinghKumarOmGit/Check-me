"use client";

import React from "react";

interface CircularRingProps {
  dayName: string; // "Mon", "Tue"
  dayOfMonth: number | string; // 28, 29, "01"
  score: number; // 0 to 100
  isSelected?: boolean;
  isToday?: boolean;
  size?: number; // default 60
  strokeWidth?: number; // default 4.5
  onClick?: () => void;
  showLabels?: boolean; // show dayName above & percentage below
  horizontalRow?: boolean; // if true, shows in a horizontal row layout for single column list
  dateString?: string;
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
  dateString
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, score));
  const offset = circumference - (clampedScore / 100) * circumference;

  // Determine arc & label color based on score (matching the user's uploaded reference image)
  let arcColor = "#1e3a8a"; // default deep navy
  let textColor = "text-blue-900 dark:text-blue-300";

  if (clampedScore >= 80) {
    arcColor = "#1e3a8a"; // deep navy blue
    textColor = "text-slate-800 dark:text-slate-200";
  } else if (clampedScore >= 60) {
    arcColor = "#10b981"; // teal / emerald
    textColor = "text-emerald-600 dark:text-emerald-400";
  } else if (clampedScore >= 40) {
    arcColor = "#6366f1"; // purple / indigo
    textColor = "text-indigo-600 dark:text-indigo-400";
  } else if (clampedScore > 0) {
    arcColor = "#f97316"; // warm orange
    textColor = "text-orange-600 dark:text-orange-400";
  } else {
    arcColor = "transparent";
    textColor = "text-zinc-400 dark:text-zinc-500";
  }

  const paddedDay = typeof dayOfMonth === "number" ? String(dayOfMonth).padStart(2, "0") : dayOfMonth;

  const ringGraphic = (
    <div className="relative flex items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-zinc-200 dark:text-zinc-800 fill-none"
        />
        {/* Progress Arc */}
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
      {/* Day Number inside the circle */}
      <span className="absolute inset-0 flex items-center justify-center font-semibold text-sm tracking-tight text-zinc-800 dark:text-zinc-100">
        {paddedDay}
      </span>
    </div>
  );

  // If horizontalRow is requested (for single-column list with full details):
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
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {dayName}, {paddedDay}
              </span>
              {isToday && (
                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                  Today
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

  // Vertical card style (Day label above, ring in center, percentage below)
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
      {showLabels && (
        <span className={`text-xs font-semibold font-mono mt-1 ${textColor}`}>
          {clampedScore > 0 ? `${clampedScore}%` : "0%"}
        </span>
      )}
    </button>
  );
};
