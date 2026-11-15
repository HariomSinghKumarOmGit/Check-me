"use client";

import React from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { DailyTrackingRecord } from "@/types/tracker";
import { getMLPlanForDay, getRustPlanForDay } from "@/data/syllabus";
import { playAppleHapticChime } from "@/lib/notifications";

interface SyllabusSectionProps {
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
}

export const SyllabusSection: React.FC<SyllabusSectionProps> = ({
  record,
  onUpdateRecord
}) => {
  const currentMLDay = record.mlDayNumber || 1;
  const currentRustDay = record.rustDayNumber || 1;

  const mlPlan = getMLPlanForDay(currentMLDay);
  const rustPlan = getRustPlanForDay(currentRustDay);

  const toggleML = () => {
    playAppleHapticChime();
    onUpdateRecord({ mlCompleted: !record.mlCompleted });
  };

  const toggleRust = () => {
    playAppleHapticChime();
    onUpdateRecord({ rustCompleted: !record.rustCompleted });
  };

  const changeMLDay = (delta: number) => {
    const next = Math.min(20, Math.max(1, currentMLDay + delta));
    onUpdateRecord({ mlDayNumber: next });
  };

  const changeRustDay = (delta: number) => {
    const next = Math.min(20, Math.max(1, currentRustDay + delta));
    onUpdateRecord({ rustDayNumber: next });
  };

  const insertNoteTemplate = (prefix: string) => {
    const existing = record.syllabusNotes || "";
    const updated = existing ? `${existing}\n${prefix} ` : `${prefix} `;
    onUpdateRecord({ syllabusNotes: updated });
  };

  return (
    <section className="apple-card p-4 sm:p-5 space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xs uppercase tracking-wider font-semibold text-zinc-400 dark:text-zinc-500">
            First Half
          </h2>
          <p className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Syllabus Tasks • Parallel Tracks
          </p>
        </div>
        <span className="text-[11px] font-mono text-zinc-400">
          ML 30 pts • Rust 10 pts
        </span>
      </div>

      {/* Track A: Machine Learning */}
      <div className="rounded-2xl hairline-border bg-zinc-50/60 dark:bg-zinc-900/30 p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {/* Custom Apple Checkbox */}
            <button
              onClick={toggleML}
              aria-label="Toggle Track A completion"
              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all mt-0.5 flex-shrink-0 ${
                record.mlCompleted
                  ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm"
                  : "hairline-border bg-white dark:bg-zinc-800 text-transparent hover:border-zinc-400"
              }`}
            >
              <Check className={`w-3.5 h-3.5 stroke-[2.5] ${record.mlCompleted ? "opacity-100" : "opacity-0"}`} />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Track A: Machine Learning
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                  30 pts
                </span>
                <span className="text-[11px] font-mono text-zinc-500">
                  Day {currentMLDay} of 20
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 break-words mt-0.5">
                Vids {mlPlan?.startVid}-{mlPlan?.endVid} ({mlPlan?.minutes}m) • {mlPlan?.topics}
              </p>
            </div>
          </div>

          {/* Day Stepper */}
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => changeMLDay(-1)}
              disabled={currentMLDay <= 1}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 disabled:opacity-30 disabled:hover:text-zinc-400 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => changeMLDay(1)}
              disabled={currentMLDay >= 20}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 disabled:opacity-30 disabled:hover:text-zinc-400 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thin Progress Bar per Track */}
        <div className="w-full h-1 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-zinc-800 dark:bg-zinc-300 rounded-full transition-all duration-300"
            style={{ width: `${(currentMLDay / 20) * 100}%` }}
          />
        </div>
      </div>

      {/* Track B: Rust */}
      <div className="rounded-2xl hairline-border bg-zinc-50/60 dark:bg-zinc-900/30 p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {/* Custom Apple Checkbox */}
            <button
              onClick={toggleRust}
              aria-label="Toggle Track B completion"
              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all mt-0.5 flex-shrink-0 ${
                record.rustCompleted
                  ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm"
                  : "hairline-border bg-white dark:bg-zinc-800 text-transparent hover:border-zinc-400"
              }`}
            >
              <Check className={`w-3.5 h-3.5 stroke-[2.5] ${record.rustCompleted ? "opacity-100" : "opacity-0"}`} />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Track B: Rust Programming
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                  10 pts
                </span>
                <span className="text-[11px] font-mono text-zinc-500">
                  Day {currentRustDay} of 20
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 break-words mt-0.5">
                {rustPlan?.summary}
              </p>
            </div>
          </div>

          {/* Day Stepper */}
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => changeRustDay(-1)}
              disabled={currentRustDay <= 1}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 disabled:opacity-30 disabled:hover:text-zinc-400 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => changeRustDay(1)}
              disabled={currentRustDay >= 20}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 disabled:opacity-30 disabled:hover:text-zinc-400 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thin Progress Bar per Track */}
        <div className="w-full h-1 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-zinc-800 dark:bg-zinc-300 rounded-full transition-all duration-300"
            style={{ width: `${(currentRustDay / 20) * 100}%` }}
          />
        </div>
      </div>

      {/* Free-text notes field for First Half (Done vs Missed) */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-500 font-medium">Syllabus Notes</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => insertNoteTemplate("• Done:")}
              className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline"
            >
              + Done
            </button>
            <span className="text-zinc-300 dark:text-zinc-700">|</span>
            <button
              type="button"
              onClick={() => insertNoteTemplate("• Didn't in first half:")}
              className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline"
            >
              + Didn't in 1st half
            </button>
          </div>
        </div>

        <textarea
          value={record.syllabusNotes || ""}
          onChange={(e) => onUpdateRecord({ syllabusNotes: e.target.value })}
          rows={3}
          placeholder="Log what was completed and what didn't get done in today's syllabus..."
          className="w-full rounded-xl hairline-border bg-zinc-50/50 dark:bg-zinc-900/40 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400/40 resize-none transition-all"
        />
      </div>
    </section>
  );
};
