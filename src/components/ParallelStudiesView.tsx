"use client";

import React, { useState } from "react";
import confetti from "canvas-confetti";
import { Check, ChevronRight, ChevronDown, Search } from "lucide-react";
import { ML_20_DAY_PLAN } from "@/data/mlPlan";
import { RUST_20_DAY_PLAN } from "@/data/rustPlan";
import { StudyState, DailyTrackingRecord } from "@/types/tracker";

interface ParallelStudiesViewProps {
  state: StudyState;
  record: DailyTrackingRecord;
  selectedDate: string;
  onUpdateState: (updates: Partial<StudyState>) => void;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  onPlaySound?: () => void;
}

export const ParallelStudiesView: React.FC<ParallelStudiesViewProps> = ({
  state,
  record,
  selectedDate,
  onUpdateState,
  onUpdateRecord,
  onPlaySound
}) => {
  const [activeTab, setActiveTab] = useState<"side-by-side" | "ml" | "rust">("side-by-side");
  const [searchFilter, setSearchFilter] = useState("");
  const [expandedDayML, setExpandedDayML] = useState<number | null>(state.currentDayML);
  const [expandedDayRust, setExpandedDayRust] = useState<number | null>(state.currentDayRust);

  const mlCompletedCount = Object.values(state.mlDays).filter(d => d.completed).length;
  const mlPercent = Math.round((mlCompletedCount / 20) * 100);
  const currentMLPlan = ML_20_DAY_PLAN.find(p => p.day === state.currentDayML) || ML_20_DAY_PLAN[0];

  const rustCompletedCount = Object.values(state.rustDays).filter(d => d.completed).length;
  const rustPercent = Math.round((rustCompletedCount / 20) * 100);
  const currentRustPlan = RUST_20_DAY_PLAN.find(p => p.day === state.currentDayRust) || RUST_20_DAY_PLAN[0];

  const triggerConfettiEffect = () => {
    confetti({ particleCount: 50, spread: 50, origin: { y: 0.7 } });
    if (onPlaySound) onPlaySound();
  };

  const toggleMLDay = (dayNum: number) => {
    const isCurrentlyDone = Boolean(state.mlDays[dayNum]?.completed);
    const updated = {
      ...state.mlDays,
      [dayNum]: {
        completed: !isCurrentlyDone,
        completedAt: !isCurrentlyDone ? new Date().toISOString() : undefined,
        notes: state.mlDays[dayNum]?.notes || ""
      }
    };
    onUpdateState({ mlDays: updated });
    if (dayNum === state.currentDayML) {
      onUpdateRecord({ mlCompleted: !isCurrentlyDone, mlDayNumber: dayNum });
    }
    if (!isCurrentlyDone) triggerConfettiEffect();
  };

  const toggleRustDay = (dayNum: number) => {
    const isCurrentlyDone = Boolean(state.rustDays[dayNum]?.completed);
    const updated = {
      ...state.rustDays,
      [dayNum]: {
        completed: !isCurrentlyDone,
        completedAt: !isCurrentlyDone ? new Date().toISOString() : undefined,
        notes: state.rustDays[dayNum]?.notes || ""
      }
    };
    onUpdateState({ rustDays: updated });
    if (dayNum === state.currentDayRust) {
      onUpdateRecord({ rustCompleted: !isCurrentlyDone, rustDayNumber: dayNum });
    }
    if (!isCurrentlyDone) triggerConfettiEffect();
  };

  const formatMins = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${String(m).padStart(2, "0")}m`;
  };

  return (
    <div className="clean-card rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Top Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b clean-border">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
            Parallel Sprints:
          </span>
          <div className="flex rounded-lg clean-subtle border clean-border p-0.5 text-xs font-mono">
            <button
              onClick={() => setActiveTab("side-by-side")}
              className={`px-2.5 py-1 rounded transition ${
                activeTab === "side-by-side"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              Side-by-Side
            </button>
            <button
              onClick={() => setActiveTab("ml")}
              className={`px-2.5 py-1 rounded transition ${
                activeTab === "ml"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              ML 20-Day
            </button>
            <button
              onClick={() => setActiveTab("rust")}
              className={`px-2.5 py-1 rounded transition ${
                activeTab === "rust"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              Rust 20-Day
            </button>
          </div>
        </div>

        {/* Minimal Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search topics, videos..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="pl-8 pr-3 py-1 clean-subtle border clean-border rounded-lg text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-500 focus:outline-none w-full sm:w-56 font-mono"
          />
        </div>
      </div>

      {/* "WHAT I AM DOING RIGHT NOW" — Active Parallel Focus */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* ML Active Card */}
        <div className="clean-subtle p-3.5 rounded-lg border clean-border space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              Track 1: ML Day {state.currentDayML} / 20
            </span>
            <span className="text-zinc-500">
              {mlCompletedCount}/20 done ({mlPercent}%)
            </span>
          </div>

          <div>
            <h4 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
              Videos {currentMLPlan.startVid}&ndash;{currentMLPlan.endVid}: {currentMLPlan.topics?.slice(0, 60)}...
            </h4>
            <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
              Runtime: {formatMins(currentMLPlan.minutes)} &bull; {currentMLPlan.endVid - currentMLPlan.startVid + 1} videos
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={() => toggleMLDay(state.currentDayML)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-mono font-medium transition border ${
                state.mlDays[state.currentDayML]?.completed
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 font-bold"
                  : "clean-card text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{state.mlDays[state.currentDayML]?.completed ? "Completed Today" : "Mark Day Complete"}</span>
            </button>
          </div>
        </div>

        {/* Rust Active Card */}
        <div className="clean-subtle p-3.5 rounded-lg border clean-border space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              Track 2: Rust Day {state.currentDayRust} / 20
            </span>
            <span className="text-zinc-500">
              {rustCompletedCount}/20 done ({rustPercent}%)
            </span>
          </div>

          <div>
            <h4 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
              {currentRustPlan.summary}
            </h4>
            <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
              {currentRustPlan.lessons.map(l => l.title).join(", ").slice(0, 65)}...
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={() => toggleRustDay(state.currentDayRust)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-mono font-medium transition border ${
                state.rustDays[state.currentDayRust]?.completed
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 font-bold"
                  : "clean-card text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{state.rustDays[state.currentDayRust]?.completed ? "Completed Today" : "Mark Day Complete"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Parallel 20-Day Detailed Sprints */}
      <div className={`grid gap-4 ${activeTab === "side-by-side" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"}`}>
        {/* ML Roadmap */}
        {(activeTab === "side-by-side" || activeTab === "ml") && (
          <div className="clean-subtle rounded-lg border clean-border p-3">
            <div className="flex justify-between items-center pb-2 border-b clean-border text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              <span>CampusX ML Roadmap (20 Days)</span>
              <span>{mlCompletedCount} / 20</span>
            </div>

            <div className="divide-y clean-border max-h-[460px] overflow-y-auto pr-1 mt-1 space-y-1">
              {ML_20_DAY_PLAN.filter(p => {
                if (!searchFilter) return true;
                const q = searchFilter.toLowerCase();
                return `day ${p.day}`.includes(q) || `videos ${p.startVid}-${p.endVid}`.includes(q) || (p.topics || "").toLowerCase().includes(q);
              }).map((item) => {
                const isDone = Boolean(state.mlDays[item.day]?.completed);
                const isCurrent = item.day === state.currentDayML;
                const isExpanded = expandedDayML === item.day;

                return (
                  <div key={`ml-${item.day}`} className="pt-2 pb-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <button
                          onClick={() => toggleMLDay(item.day)}
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center transition border ${
                            isDone ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-zinc-900 dark:border-zinc-100" : "clean-border"
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3" />}
                        </button>
                        <div className="min-w-0 flex-1 font-mono">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-zinc-900 dark:text-zinc-100">Day {item.day}</span>
                            <span className="text-[10px] text-zinc-400">Vids {item.startVid}&ndash;{item.endVid}</span>
                            <span className="text-[10px] text-zinc-400">({formatMins(item.minutes)})</span>
                            {isCurrent && <span className="text-[9px] px-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">Active</span>}
                          </div>
                          <p className="text-[11px] text-zinc-500 font-sans mt-0.5 line-clamp-1">{item.topics}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 font-mono text-[10px]">
                        <button
                          onClick={() => onUpdateState({ currentDayML: item.day })}
                          className="px-1.5 py-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                        >
                          {isCurrent ? "Active" : "Set"}
                        </button>
                        <button onClick={() => setExpandedDayML(isExpanded ? null : item.day)} className="p-0.5 text-zinc-400">
                          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 pt-1 border-t clean-border">
                        <textarea
                          rows={2}
                          value={state.mlDays[item.day]?.notes || ""}
                          onChange={(e) => {
                            const updated = {
                              ...state.mlDays,
                              [item.day]: { ...state.mlDays[item.day], notes: e.target.value }
                            };
                            onUpdateState({ mlDays: updated });
                          }}
                          placeholder="Session formulas, algorithm details..."
                          className="w-full p-1.5 clean-card border clean-border rounded text-[11px] font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none resize-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Rust Roadmap */}
        {(activeTab === "side-by-side" || activeTab === "rust") && (
          <div className="clean-subtle rounded-lg border clean-border p-3">
            <div className="flex justify-between items-center pb-2 border-b clean-border text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              <span>Rust Systems Roadmap (20 Days)</span>
              <span>{rustCompletedCount} / 20</span>
            </div>

            <div className="divide-y clean-border max-h-[460px] overflow-y-auto pr-1 mt-1 space-y-1">
              {RUST_20_DAY_PLAN.filter(p => {
                if (!searchFilter) return true;
                const q = searchFilter.toLowerCase();
                return `day ${p.day}`.includes(q) || p.summary.toLowerCase().includes(q) || p.lessons.some(l => l.title.toLowerCase().includes(q));
              }).map((item) => {
                const isDone = Boolean(state.rustDays[item.day]?.completed);
                const isCurrent = item.day === state.currentDayRust;
                const isExpanded = expandedDayRust === item.day;

                return (
                  <div key={`rust-${item.day}`} className="pt-2 pb-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <button
                          onClick={() => toggleRustDay(item.day)}
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center transition border ${
                            isDone ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-zinc-900 dark:border-zinc-100" : "clean-border"
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3" />}
                        </button>
                        <div className="min-w-0 flex-1 font-mono">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-zinc-900 dark:text-zinc-100">Day {item.day}</span>
                            <span className="text-[10px] text-zinc-400">{item.lessons.length} lessons</span>
                            {isCurrent && <span className="text-[9px] px-1 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">Active</span>}
                          </div>
                          <p className="text-[11px] text-zinc-500 font-sans mt-0.5 line-clamp-1">{item.summary}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 font-mono text-[10px]">
                        <button
                          onClick={() => onUpdateState({ currentDayRust: item.day })}
                          className="px-1.5 py-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                        >
                          {isCurrent ? "Active" : "Set"}
                        </button>
                        <button onClick={() => setExpandedDayRust(isExpanded ? null : item.day)} className="p-0.5 text-zinc-400">
                          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 pt-1 border-t clean-border space-y-1">
                        <div className="space-y-1">
                          {item.lessons.map(l => (
                            <div key={l.id} className="p-1.5 clean-card border clean-border rounded text-[11px]">
                              <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex justify-between font-mono">
                                <span>{l.title}</span>
                                <span className="text-zinc-400">{l.timeRange}</span>
                              </div>
                              <p className="text-zinc-500 text-[10px] mt-0.5">{l.description}</p>
                            </div>
                          ))}
                        </div>
                        <textarea
                          rows={2}
                          value={state.rustDays[item.day]?.notes || ""}
                          onChange={(e) => {
                            const updated = {
                              ...state.rustDays,
                              [item.day]: { ...state.rustDays[item.day], notes: e.target.value }
                            };
                            onUpdateState({ rustDays: updated });
                          }}
                          placeholder="Borrowing rules, memory notes..."
                          className="w-full p-1.5 clean-card border clean-border rounded text-[11px] font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none resize-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
