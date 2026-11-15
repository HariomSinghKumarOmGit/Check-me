"use client";

import React, { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Clock, Check } from "lucide-react";
import { DailyTrackingRecord } from "@/types/tracker";

interface SittingFocusTrackerProps {
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  onPlaySound?: () => void;
}

export const SittingFocusTracker: React.FC<SittingFocusTrackerProps> = ({
  record,
  onUpdateRecord,
  onPlaySound
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [activeSeconds, setActiveSeconds] = useState(0);

  const totalMinutes = (record.sittingMinutes || 0) + Math.floor(activeSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const currentHoursDecimal = Math.round((totalMinutes / 60) * 10) / 10;

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRunning) {
      interval = setInterval(() => {
        setActiveSeconds((prev) => {
          const next = prev + 1;
          if (next >= 60) {
            onUpdateRecord({ sittingMinutes: (record.sittingMinutes || 0) + 1 });
            return 0;
          }
          return next;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, record.sittingMinutes, onUpdateRecord]);

  const addMinutes = (mins: number) => {
    const next = Math.max(0, (record.sittingMinutes || 0) + mins);
    onUpdateRecord({ sittingMinutes: next });
    if (onPlaySound && mins > 0) onPlaySound();
  };

  const setManualHours = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val) && val >= 0) {
      onUpdateRecord({ sittingMinutes: Math.round(val * 60) });
    }
  };

  const isBaseline = totalMinutes >= 240; // 4h
  const isOptimal = totalMinutes >= 360;  // 6h
  const isIncredible = totalMinutes >= 480; // 8h

  return (
    <div className="clean-card rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b clean-border">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Deep Focus / Sitting Target
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold border clean-border">
              40% Weight
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
            Daily Standard: 4–6 Hours (6–8h Superhuman)
          </h3>
        </div>

        <div>
          {isIncredible ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 text-xs font-mono font-bold">
              ★ 8h+ Superhuman Reached
            </span>
          ) : isOptimal ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-mono font-bold">
              ✓ 6h Optimal Met (40/40 pts)
            </span>
          ) : isBaseline ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-xs font-mono border clean-border">
              ✓ 4h Baseline Reached
            </span>
          ) : (
            <span className="text-xs text-zinc-400 font-mono">
              Aim for &ge; 4.0h today
            </span>
          )}
        </div>
      </div>

      {/* Timer & Controls Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        {/* Digital Clock Display */}
        <div className="clean-subtle p-4 rounded-lg border clean-border flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">
            Logged Sitting Time
          </span>
          <div className="font-mono text-3xl sm:text-4xl font-black text-zinc-900 dark:text-zinc-100 mt-1 flex items-baseline gap-1">
            <span>{hours}h</span>
            <span>{String(minutes).padStart(2, "0")}m</span>
            {isRunning && (
              <span className="text-xs text-zinc-400 font-mono">
                :{String(activeSeconds).padStart(2, "0")}s
              </span>
            )}
          </div>
          <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
            {currentHoursDecimal} hours
          </div>

          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={() => setIsRunning(!isRunning)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                isRunning
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-700"
              }`}
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isRunning ? "Pause" : "Start Focus Timer"}</span>
            </button>

            {totalMinutes > 0 && (
              <button
                onClick={() => {
                  if (confirm("Reset sitting hours to 0 for today?")) {
                    setActiveSeconds(0);
                    setIsRunning(false);
                    onUpdateRecord({ sittingMinutes: 0 });
                  }
                }}
                className="p-1.5 rounded-lg clean-card text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                title="Reset"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Add Presets & Minimal Gauge */}
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs font-mono text-zinc-500 mb-1">
              <span>Goal Milestones</span>
              <span>{Math.min(100, Math.round((totalMinutes / 360) * 100))}%</span>
            </div>
            <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, (totalMinutes / 480) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-zinc-400 font-mono mt-1">
              <span>0h</span>
              <span className={totalMinutes >= 240 ? "text-zinc-900 dark:text-zinc-100 font-bold" : ""}>4h (Base)</span>
              <span className={totalMinutes >= 360 ? "text-zinc-900 dark:text-zinc-100 font-bold" : ""}>6h (Optimal)</span>
              <span className={totalMinutes >= 480 ? "text-zinc-900 dark:text-zinc-100 font-bold" : ""}>8h (Peak)</span>
            </div>
          </div>

          <div>
            <span className="text-[10px] font-mono text-zinc-400 block mb-1">Quick Presets:</span>
            <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
              <button
                onClick={() => addMinutes(30)}
                className="py-1 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                +30m
              </button>
              <button
                onClick={() => addMinutes(60)}
                className="py-1 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                +1h
              </button>
              <button
                onClick={() => addMinutes(120)}
                className="py-1 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                +2h
              </button>
              <button
                onClick={() => addMinutes(-30)}
                className="py-1 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400"
              >
                -30m
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <span className="text-xs text-zinc-500">Direct input:</span>
            <input
              type="number"
              step="0.5"
              min="0"
              max="24"
              value={currentHoursDecimal || ""}
              onChange={setManualHours}
              placeholder="e.g. 5"
              className="w-20 px-2 py-0.5 clean-subtle border clean-border rounded text-xs text-zinc-900 dark:text-zinc-100 font-mono focus:outline-none"
            />
            <span className="text-xs text-zinc-400">hours</span>
          </div>
        </div>
      </div>
    </div>
  );
};
