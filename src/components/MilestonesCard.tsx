"use client";

import React, { useState } from "react";
import { Check, Plus, Trash2, Droplets, Dumbbell, BookOpen, Clock, Bell, Sparkles } from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord, CustomMilestoneItem } from "@/types/tracker";
import { getMLPlanForDay, getRustPlanForDay } from "@/data/syllabus";
import { formatMinutesToHours, getDaysUntilExam } from "@/lib/scoring";
import { playAppleHapticChime } from "@/lib/notifications";

interface MilestonesCardProps {
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  examDate?: string;
  examReminderTitle?: string;
  isSaving?: boolean;
}

export const MilestonesCard: React.FC<MilestonesCardProps> = ({
  record,
  onUpdateRecord,
  examDate = "2026-12-16",
  examReminderTitle = "Prepare for DSA midterm",
  isSaving = false
}) => {
  const currentMLDay = record.mlDayNumber || 1;
  const currentRustDay = record.rustDayNumber || 1;
  const mlPlan = getMLPlanForDay(currentMLDay);
  const rustPlan = getRustPlanForDay(currentRustDay);

  const daysUntilExam = getDaysUntilExam(examDate);
  const waterBottles = record.waterBottles ?? 0;

  // New custom milestone form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");

  const triggerConfetti = () => {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
      colors: ["#3b82f6", "#10b981", "#f59e0b", "#6366f1"]
    });
  };

  const toggleML = () => {
    playAppleHapticChime();
    const next = !record.mlCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({ mlCompleted: next });
  };

  const toggleRust = () => {
    playAppleHapticChime();
    const next = !record.rustCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({ rustCompleted: next });
  };

  const toggleCollege = () => {
    playAppleHapticChime();
    const next = !record.collegeCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({
      collegeCompleted: next,
      collegeMinutes: next ? Math.max(60, record.collegeMinutes || 0) : 0,
      collegeSkipped: false
    });
  };

  const toggleGym = () => {
    playAppleHapticChime();
    const next = !record.gymCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({ gymCompleted: next });
  };

  const cycleWaterBottles = () => {
    playAppleHapticChime();
    const next = waterBottles >= 4 ? 0 : waterBottles + 1;
    if (next === 4) triggerConfetti();
    onUpdateRecord({ waterBottles: next });
  };

  const toggleExamCheck = () => {
    playAppleHapticChime();
    // Toggle sitting or notes target
    const currentNotes = record.sittingNotes || "";
    const isDone = currentNotes.includes("Exam revision complete");
    const updated = isDone
      ? currentNotes.replace("Exam revision complete\n", "").replace("Exam revision complete", "")
      : (currentNotes ? `${currentNotes}\nExam revision complete` : "Exam revision complete");
    onUpdateRecord({ sittingNotes: updated });
  };

  const isExamTaskChecked = Boolean(record.sittingNotes && record.sittingNotes.includes("Exam revision complete"));

  // Custom Milestones helpers
  const handleToggleCustom = (id: string) => {
    playAppleHapticChime();
    const list = (record.customMilestones || []).map((item) =>
      item.id === id ? { ...item, completed: !item.completed } : item
    );
    onUpdateRecord({ customMilestones: list });
  };

  const handleDeleteCustom = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const list = (record.customMilestones || []).filter((item) => item.id !== id);
    onUpdateRecord({ customMilestones: list });
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const newItem: CustomMilestoneItem = {
      id: Date.now().toString(),
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || undefined,
      completed: false
    };
    onUpdateRecord({
      customMilestones: [...(record.customMilestones || []), newItem]
    });
    setNewTitle("");
    setNewSubtitle("");
    setShowAddForm(false);
  };

  // ML formatted time
  const mlDurationText = mlPlan ? formatMinutesToHours(mlPlan.minutes) : "2h 45m";
  const mlVideosText = mlPlan ? `Video ${mlPlan.startVid}-${mlPlan.endVid}` : `Day ${currentMLDay}`;

  // Rust formatted topics & lessons
  const rustTitleText = rustPlan ? `Rust Systems (Day ${currentRustDay})` : "Rust Systems Practice";
  const rustSubtitleText = rustPlan ? rustPlan.summary : "Ownership, borrowing & systems programming";

  return (
    <div className="bg-white dark:bg-[#121214] rounded-3xl p-5 sm:p-6 shadow-sm border border-zinc-200/80 dark:border-zinc-800/80 space-y-5 transition-colors">
      {/* Card Header matching screenshot */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Today&apos;s Milestones
        </h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Stay focused, keep the streak alive!
        </p>
      </div>

      {/* Milestones List */}
      <div className="space-y-2.5">
        {/* 1. Machine Learning */}
        <div
          onClick={toggleML}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleML(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer ${
            record.mlCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Custom rounded checkbox matching screenshot */}
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                record.mlCompleted
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {record.mlCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Machine Learning ({mlVideosText})
              </h3>
              <p className={`text-xs mt-0.5 font-medium ${
                record.mlCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
              }`}>
                {record.mlCompleted ? `Done: ${mlDurationText}` : `Target: ${mlDurationText}`}
              </p>
            </div>
          </div>
        </div>

        {/* 2. Secondary Track / Rust Systems */}
        <div
          onClick={toggleRust}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleRust(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer ${
            record.rustCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                record.rustCompleted
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {record.rustCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                {rustTitleText}
              </h3>
              <p className={`text-xs mt-0.5 font-medium truncate ${
                record.rustCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
              }`}>
                {record.rustCompleted ? "Completed" : rustSubtitleText}
              </p>
            </div>
          </div>
        </div>

        {/* 3. Go to Gym */}
        <div
          onClick={toggleGym}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleGym(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer ${
            record.gymCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                record.gymCompleted
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {record.gymCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Go to Gym
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium">
                Upper Body &amp; Cardio
              </p>
            </div>
          </div>
        </div>

        {/* 4. Drink 2 Liters Water */}
        <div
          onClick={cycleWaterBottles}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") cycleWaterBottles(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer ${
            waterBottles >= 4
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                waterBottles >= 4
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {waterBottles >= 4 && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Drink 2 Liters Water
              </h3>
              <p className={`text-xs mt-0.5 font-medium ${
                waterBottles >= 4 ? "text-emerald-600 dark:text-emerald-400" : "text-blue-600 dark:text-blue-400"
              }`}>
                {waterBottles}/4 Bottles logged
              </p>
            </div>
          </div>

          <span className="text-[11px] font-medium text-zinc-400 px-2 py-0.5 rounded-full bg-black/[0.03] dark:bg-white/[0.04]">
            Tap to log +1
          </span>
        </div>

        {/* 5. Study for College */}
        <div
          onClick={toggleCollege}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleCollege(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer ${
            record.collegeCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                record.collegeCompleted
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {record.collegeCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Study for College
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium">
                OS Notes Revision
              </p>
            </div>
          </div>
        </div>

        {/* 6. Reminder: Exam in X Days */}
        <div
          onClick={toggleExamCheck}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleExamCheck(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer ${
            isExamTaskChecked
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                isExamTaskChecked
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {isExamTaskChecked && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Reminder: Exam in {daysUntilExam} Days
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium">
                {examReminderTitle}
              </p>
            </div>
          </div>
        </div>

        {/* Any custom milestones added by user */}
        {(record.customMilestones || []).map((item) => (
          <div
            key={item.id}
            onClick={() => handleToggleCustom(item.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleToggleCustom(item.id); }}
            className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group ${
              item.completed
                ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                  item.completed
                    ? "bg-[#1e3a8a] text-white shadow-sm"
                    : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                }`}
              >
                {item.completed && <Check className="w-4 h-4 stroke-[2.5]" />}
              </div>

              <div className="min-w-0">
                <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                  {item.title}
                </h3>
                {item.subtitle && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium">
                    {item.subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => handleDeleteCustom(item.id, e)}
              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-zinc-400 hover:text-red-500 transition-opacity"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Add Custom Milestone Form Button */}
      {showAddForm ? (
        <form onSubmit={handleAddCustom} className="p-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2 bg-zinc-50/60 dark:bg-zinc-900/40">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Milestone title (e.g. Solve 3 LeetCode problems)"
            className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            autoFocus
          />
          <input
            type="text"
            value={newSubtitle}
            onChange={(e) => setNewSubtitle(e.target.value)}
            placeholder="Subtitle or target notes (optional)"
            className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs px-3 py-1.5 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-xs px-3.5 py-1.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
            >
              Add Milestone
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="w-full py-2 border border-dashed border-zinc-300 dark:border-zinc-700/80 rounded-2xl text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:border-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Custom Milestone</span>
        </button>
      )}

      {/* Logs section matching screenshot */}
      <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
        {/* First Half Log */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            First Half Log
          </label>
          <textarea
            rows={2}
            value={record.syllabusNotes || ""}
            onChange={(e) => onUpdateRecord({ syllabusNotes: e.target.value })}
            placeholder="Note what you achieved in the morning..."
            className="w-full text-xs rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
          />
        </div>

        {/* Second Half Log */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            Second Half Log
          </label>
          <textarea
            rows={2}
            value={record.sittingNotes || ""}
            onChange={(e) => onUpdateRecord({ sittingNotes: e.target.value })}
            placeholder="Log your afternoon progress and learning..."
            className="w-full text-xs rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
          />
        </div>
      </div>

      {/* Auto-saving indicator at bottom right matching screenshot */}
      <div className="flex items-center justify-end gap-1.5 pt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
        <span className={`w-2 h-2 rounded-full ${
          isSaving ? "bg-amber-400 animate-ping" : "bg-blue-400/80"
        }`} />
        <span>{isSaving ? "Syncing..." : "Auto-saving..."}</span>
      </div>
    </div>
  );
};
