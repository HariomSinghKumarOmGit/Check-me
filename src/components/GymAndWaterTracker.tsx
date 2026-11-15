"use client";

import React, { useState } from "react";
import { Droplets, Dumbbell, Plus, Minus, Lock, Check } from "lucide-react";
import { DailyTrackingRecord } from "@/types/tracker";
import { isBeforeDec1 } from "@/lib/scoring";

interface GymAndWaterTrackerProps {
  record: DailyTrackingRecord;
  selectedDate: string;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  onPlaySound?: () => void;
}

export const GymAndWaterTracker: React.FC<GymAndWaterTrackerProps> = ({
  record,
  selectedDate,
  onUpdateRecord,
  onPlaySound
}) => {
  const [showEarlyUnlock, setShowEarlyUnlock] = useState(false);
  const beforeDec1 = isBeforeDec1(selectedDate);

  const waterMl = record.waterMl || 0;
  const waterTarget = 2000;
  const waterPercent = Math.min(100, Math.round((waterMl / waterTarget) * 100));
  const waterLitres = (waterMl / 1000).toFixed(2);

  const addWater = (amount: number) => {
    const next = Math.max(0, waterMl + amount);
    onUpdateRecord({ waterMl: next });
    if (onPlaySound && amount > 0) onPlaySound();
  };

  const workoutTypes = ["Push (Chest/Triceps)", "Pull (Back/Biceps)", "Legs & Core", "Upper Body", "Lower Body", "Cardio", "Rest & Mobility"];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* 1. Hydration — 2.0 Liters */}
      <div className="clean-card rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex justify-between items-center pb-2 border-b clean-border">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                Hydration Goal (5%)
              </span>
            </div>
            <h4 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
              2.0 Liters Daily
            </h4>
          </div>
          <div className="text-right font-mono">
            <span className="text-xl font-bold text-zinc-900 dark:text-zinc-100">{waterLitres}</span>
            <span className="text-xs text-zinc-400"> / 2.0L</span>
          </div>
        </div>

        {/* Minimal Progress Bar */}
        <div className="space-y-1">
          <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-300"
              style={{ width: `${waterPercent}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
            <span>0L</span>
            <span>1.0L</span>
            <span className={waterMl >= 2000 ? "text-zinc-900 dark:text-zinc-100 font-bold" : ""}>2.0L Goal</span>
          </div>
        </div>

        {/* Quick Log Buttons */}
        <div className="flex items-center gap-2 pt-1 font-mono text-xs">
          <button
            onClick={() => addWater(250)}
            className="flex-1 py-1.5 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-center"
          >
            +250ml
          </button>
          <button
            onClick={() => addWater(500)}
            className="flex-1 py-1.5 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-center"
          >
            +500ml
          </button>
          <button
            onClick={() => addWater(1000)}
            className="flex-1 py-1.5 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-center"
          >
            +1000ml
          </button>
          {waterMl > 0 && (
            <button
              onClick={() => addWater(-250)}
              className="py-1.5 px-2 clean-subtle rounded border clean-border hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400"
              title="Undo 250ml"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Gym Tracker — Unlocks 1 Dec */}
      <div className="clean-card rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex justify-between items-center pb-2 border-b clean-border">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                Gym Fitness (5%)
              </span>
            </div>
            <h4 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
              Physical Training
            </h4>
          </div>
          <div>
            {beforeDec1 && !showEarlyUnlock ? (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border clean-border">
                Starts 1 Dec
              </span>
            ) : (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-bold">
                Active
              </span>
            )}
          </div>
        </div>

        {beforeDec1 && !showEarlyUnlock ? (
          <div className="clean-subtle p-3 rounded-lg border clean-border text-center space-y-1.5 text-xs">
            <p className="text-zinc-600 dark:text-zinc-400 font-sans">
              Officially starts on <strong>1 December</strong>. Full automatic credit is applied to your secondary score until then.
            </p>
            <button
              onClick={() => setShowEarlyUnlock(true)}
              className="text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 underline font-mono"
            >
              Log early workout anyway &rarr;
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <select
                value={record.gymWorkoutType || workoutTypes[0]}
                onChange={(e) => onUpdateRecord({ gymWorkoutType: e.target.value })}
                className="flex-1 clean-subtle border clean-border rounded px-2 py-1 text-xs text-zinc-800 dark:text-zinc-200 font-mono focus:outline-none"
              >
                {workoutTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <button
                onClick={() => {
                  const nextState = !record.gymCompleted;
                  onUpdateRecord({ gymCompleted: nextState });
                  if (onPlaySound && nextState) onPlaySound();
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-mono font-medium transition border ${
                  record.gymCompleted
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 font-bold"
                    : "clean-card text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800"
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{record.gymCompleted ? "Done" : "Mark Done"}</span>
              </button>
            </div>

            <textarea
              rows={1}
              value={record.gymNotes || ""}
              onChange={(e) => onUpdateRecord({ gymNotes: e.target.value })}
              placeholder="Session notes (sets, reps)..."
              className="w-full p-1.5 clean-subtle border clean-border rounded text-[11px] font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none resize-none"
            />
          </div>
        )}
      </div>
    </div>
  );
};
