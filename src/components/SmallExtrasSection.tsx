"use client";

import React, { useState } from "react";
import { Check, ChevronDown, ChevronUp, Dumbbell, GraduationCap, Droplets } from "lucide-react";
import { DailyTrackingRecord, GymLogEntry } from "@/types/tracker";
import { isBeforeDec1 } from "@/lib/scoring";
import { playAppleHapticChime } from "@/lib/notifications";

interface SmallExtrasSectionProps {
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
}

export const SmallExtrasSection: React.FC<SmallExtrasSectionProps> = ({
  record,
  onUpdateRecord
}) => {
  const beforeDec1 = isBeforeDec1(record.date);
  const [isGymExpanded, setIsGymExpanded] = useState(false);

  const collegeMinutes = record.collegeMinutes || 0;
  const isCollegeDone = record.collegeCompleted || collegeMinutes >= 60;

  const toggleCollege = () => {
    playAppleHapticChime();
    const nextCompleted = !isCollegeDone;
    onUpdateRecord({
      collegeCompleted: nextCompleted,
      collegeMinutes: nextCompleted ? Math.max(60, collegeMinutes) : 0,
      collegeSkipped: false
    });
  };

  const toggleSkipCollege = () => {
    playAppleHapticChime();
    onUpdateRecord({
      collegeSkipped: !record.collegeSkipped,
      collegeCompleted: false
    });
  };

  const toggleGym = () => {
    playAppleHapticChime();
    onUpdateRecord({ gymCompleted: !record.gymCompleted });
  };

  const updateGymField = (field: keyof GymLogEntry, val: string) => {
    const existing: GymLogEntry = record.gymLog || {
      exercise: "",
      sets: "",
      reps: "",
      weight: "",
      notes: ""
    };
    onUpdateRecord({
      gymLog: { ...existing, [field]: val },
      gymCompleted: true
    });
  };

  return (
    <div className="space-y-2.5">
      {/* College Study: Single Row */}
      <div className="apple-card px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={toggleCollege}
            aria-label="Toggle college study completion"
            className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
              isCollegeDone
                ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm"
                : "hairline-border bg-white dark:bg-zinc-800 text-transparent hover:border-zinc-400"
            }`}
          >
            <Check className={`w-3.5 h-3.5 stroke-[2.5] ${isCollegeDone ? "opacity-100" : "opacity-0"}`} />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-zinc-400" />
                College Study (1h/day)
              </span>
              <span className="text-[10px] font-mono text-zinc-400">
                {collegeMinutes}m / 60m
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 truncate">
              {beforeDec1
                ? record.collegeSkipped
                  ? "Skipped today (permitted before 1 Dec without penalty)"
                  : "Skippable before 1 Dec • Required from 1 Dec"
                : "Required 1 hour revision daily"}
            </p>
          </div>
        </div>

        {/* Action button */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {beforeDec1 && (
            <button
              onClick={toggleSkipCollege}
              className={`text-[10px] font-medium px-2 py-1 rounded-lg hairline-border transition-colors ${
                record.collegeSkipped
                  ? "bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
                  : "bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              {record.collegeSkipped ? "Skipped ✓" : "Skip"}
            </button>
          )}

          <button
            onClick={() => {
              const nextMins = Math.min(60, collegeMinutes + 30);
              onUpdateRecord({
                collegeMinutes: nextMins,
                collegeCompleted: nextMins >= 60,
                collegeSkipped: false
              });
            }}
            className="text-[10px] font-medium px-2 py-1 rounded-lg hairline-border bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            +30m
          </button>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
            10 pts
          </span>
        </div>
      </div>

      {/* Gym Workout (6 pts) */}
      <div className="apple-card overflow-hidden transition-all">
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleGym}
              aria-label="Toggle gym completion"
              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                record.gymCompleted
                  ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm"
                  : "hairline-border bg-white dark:bg-zinc-800 text-transparent hover:border-zinc-400"
              }`}
            >
              <Check className={`w-3.5 h-3.5 stroke-[2.5] ${record.gymCompleted ? "opacity-100" : "opacity-0"}`} />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-zinc-400" />
                  Gym Workout
                </span>
              </div>
              <p className="text-[11px] text-zinc-500">
                {record.gymLog?.exercise ? `${record.gymLog.exercise} logged` : "Upper body & cardio workout"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => setIsGymExpanded(!isGymExpanded)}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
            >
              <span className="text-[11px]">{isGymExpanded ? "Close" : "Log Form"}</span>
              {isGymExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
              6 pts
            </span>
          </div>
        </div>

        {/* Simple Gym Log Form */}
        {isGymExpanded && (
          <div className="hairline-top p-4 bg-zinc-50/50 dark:bg-zinc-900/30 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Exercise (e.g. Chest / Push)"
                value={record.gymLog?.exercise || ""}
                onChange={(e) => updateGymField("exercise", e.target.value)}
                className="rounded-xl hairline-border bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Sets (e.g. 4 sets)"
                value={record.gymLog?.sets || ""}
                onChange={(e) => updateGymField("sets", e.target.value)}
                className="rounded-xl hairline-border bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Reps (e.g. 10-12 reps)"
                value={record.gymLog?.reps || ""}
                onChange={(e) => updateGymField("reps", e.target.value)}
                className="rounded-xl hairline-border bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Weight (e.g. 60 kg)"
                value={record.gymLog?.weight || ""}
                onChange={(e) => updateGymField("weight", e.target.value)}
                className="rounded-xl hairline-border bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Workout notes & recovery..."
              value={record.gymLog?.notes || ""}
              onChange={(e) => updateGymField("notes", e.target.value)}
              className="w-full rounded-xl hairline-border bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none resize-none"
            />
          </div>
        )}
      </div>

      {/* Drink Water (4 pts) */}
      <div className="apple-card px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              playAppleHapticChime();
              const cur = record.waterBottles || 0;
              const next = cur >= 4 ? 0 : cur + 1;
              onUpdateRecord({ waterBottles: next });
            }}
            aria-label="Toggle water logging"
            className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
              (record.waterBottles || 0) >= 4
                ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm"
                : "hairline-border bg-white dark:bg-zinc-800 text-transparent hover:border-zinc-400"
            }`}
          >
            <Check className={`w-3.5 h-3.5 stroke-[2.5] ${(record.waterBottles || 0) >= 4 ? "opacity-100" : "opacity-0"}`} />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-blue-500" />
                Drink Water (2 Liters)
              </span>
              <span className="text-[10px] font-mono text-zinc-400">
                {record.waterBottles || 0}/4 bottles
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              1 point per 500ml bottle logged
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => {
              playAppleHapticChime();
              const cur = record.waterBottles || 0;
              const next = cur >= 4 ? 0 : cur + 1;
              onUpdateRecord({ waterBottles: next });
            }}
            className="text-[10px] font-medium px-2 py-1 rounded-lg hairline-border bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            +1 Bottle
          </button>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
            4 pts
          </span>
        </div>
      </div>
    </div>
  );
};
