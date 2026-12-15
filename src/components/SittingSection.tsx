"use client";

import React, { useState, useEffect, useRef } from "react";
import { Play, Pause, Plus, Minus, RotateCcw } from "lucide-react";
import { DailyTrackingRecord } from "@/types/tracker";
import { playAppleHapticChime } from "@/lib/notifications";

interface SittingSectionProps {
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
}

export const SittingSection: React.FC<SittingSectionProps> = ({
  record,
  onUpdateRecord
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const sittingMinutes = record.sittingMinutes || 0;
  const targetMinutes = 240; // 4 hours baseline for 40 pts (4-6h target)

  // Timer tick
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev >= 59) {
            // Add 1 minute to record
            onUpdateRecord({ sittingMinutes: (record.sittingMinutes || 0) + 1 });
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, record.sittingMinutes, onUpdateRecord]);

  const toggleTimer = () => {
    playAppleHapticChime();
    setIsRunning(!isRunning);
  };

  const addMinutes = (mins: number) => {
    playAppleHapticChime();
    const next = Math.max(0, sittingMinutes + mins);
    onUpdateRecord({ sittingMinutes: next });
  };

  const resetTimerSeconds = () => {
    setSeconds(0);
  };

  const insertNoteTemplate = (prefix: string) => {
    const existing = record.sittingNotes || "";
    const updated = existing ? `${existing}\n${prefix} ` : `${prefix} `;
    onUpdateRecord({ sittingNotes: updated });
  };

  // Status tier
  const getStatusText = (mins: number) => {
    if (mins >= 480) return { label: "Peak (8h+)", color: "text-emerald-500 bg-emerald-500/10" };
    if (mins >= 360) return { label: "Incredible (6-8h)", color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10" };
    if (mins >= 240) return { label: "On target (4-6h)", color: "text-zinc-800 dark:text-zinc-200 bg-zinc-200 dark:bg-zinc-800" };
    return { label: "In progress (<4h)", color: "text-zinc-500 bg-zinc-100 dark:bg-zinc-800" };
  };

  const status = getStatusText(sittingMinutes);
  const progressRatio = Math.min(1, sittingMinutes / targetMinutes);
  const hours = Math.floor(sittingMinutes / 60);
  const mins = sittingMinutes % 60;

  // Progress ring circumference
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progressRatio * circumference;

  return (
    <section className="apple-card p-4 sm:p-5 space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xs uppercase tracking-wider font-semibold text-zinc-400 dark:text-zinc-500">
            Second Half
          </h2>
          <p className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Sit Empty 4-6 Hours • Deep-Work Focus
          </p>
        </div>
        <span className="text-[11px] font-mono text-zinc-400">
          Weight 40% (40 pts)
        </span>
      </div>

      {/* Timer and Ring Visualizer */}
      <div className="rounded-2xl hairline-border bg-zinc-50/60 dark:bg-zinc-900/30 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Ring & Time */}
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 flex-shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 transform -rotate-90">
              <circle
                cx="40"
                cy="40"
                r={radius}
                className="stroke-zinc-200 dark:stroke-zinc-800"
                strokeWidth="3.5"
                fill="transparent"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                className="stroke-zinc-800 dark:stroke-zinc-200 transition-all duration-300"
                strokeWidth="3.5"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xs font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                {hours}h {mins}m
              </span>
              <span className="text-[9px] text-zinc-400">of 4-6h</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${status.color}`}>
                {status.label}
              </span>
              {isRunning && (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-500 font-mono tabular-nums animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Live +{String(seconds).padStart(2, "0")}s
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              4-6h is on target • 6-8h is incredible
            </p>
          </div>
        </div>

        {/* Stopwatch & Manual Controls */}
        <div className="flex items-center gap-1.5">
          {/* Start / Stop Timer Button */}
          <button
            onClick={toggleTimer}
            className={`h-9 px-3.5 rounded-xl font-medium text-xs flex items-center gap-1.5 transition-all ${
              isRunning
                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 hairline-border hover:bg-amber-500/25"
                : "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Focus</span>
              </>
            )}
          </button>

          {/* Manual quick adds */}
          <button
            onClick={() => addMinutes(15)}
            className="h-9 px-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
          >
            +15m
          </button>
          <button
            onClick={() => addMinutes(30)}
            className="h-9 px-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
          >
            +30m
          </button>
          <button
            onClick={() => addMinutes(60)}
            className="h-9 px-2.5 rounded-xl hairline-border bg-white dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
          >
            +1h
          </button>
          {sittingMinutes > 0 && (
            <button
              onClick={() => addMinutes(-15)}
              title="Subtract 15m"
              className="h-9 w-8 rounded-xl hairline-border bg-white dark:bg-zinc-800 text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center justify-center transition-colors"
            >
              <Minus className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Free-text notes field for Second Half */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-500 font-medium">Sitting Focus Notes</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => insertNoteTemplate("• Focus takeaways:")}
              className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline"
            >
              + Focus takeaways
            </button>
            <span className="text-zinc-300 dark:text-zinc-700">|</span>
            <button
              type="button"
              onClick={() => insertNoteTemplate("• Didn't in second half:")}
              className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline"
            >
              + Didn't in 2nd half
            </button>
          </div>
        </div>

        <textarea
          value={record.sittingNotes || ""}
          onChange={(e) => onUpdateRecord({ sittingNotes: e.target.value })}
          rows={3}
          placeholder="Log focus takeaways, deep work blocks, and what didn't get done in 2nd half..."
          className="w-full rounded-xl hairline-border bg-zinc-50/50 dark:bg-zinc-900/40 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400/40 resize-none transition-all"
        />
      </div>
    </section>
  );
};
