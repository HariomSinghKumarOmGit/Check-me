"use client";

import React, { useState } from "react";
import {
  Check,
  Plus,
  Trash2,
  Droplets,
  Dumbbell,
  BookOpen,
  Clock,
  Bell,
  Sparkles,
  Info,
  Calendar,
  Flame,
  CheckCircle2,
  Moon,
  Sun
} from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord, CustomMilestoneItem } from "@/types/tracker";
import { getMLPlanForDay, getRustPlanForDay } from "@/data/syllabus";
import { formatMinutesToHours, getDaysUntilExam, calculateDailyScore } from "@/lib/scoring";
import { playAppleHapticChime } from "@/lib/notifications";
import { calculateDayHalves, formatDurationHM } from "@/lib/sleepSchedule";
import {
  formatNiceDate,
  getDayOfWeekName,
  getTodayDateString,
  addDaysToDateStr,
  parseDateKey
} from "@/lib/dateUtils";
import { getNextUpcomingExam, getExamEventOnDate } from "@/data/examSchedule";

interface MilestonesCardProps {
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  examDate?: string;
  examReminderTitle?: string;
  isSaving?: boolean;
  todayDateStr?: string;
  onGoToPrevDay?: () => void;
  onGoToNextDay?: () => void;
  onGoToToday?: () => void;
  onOpenDatesheet?: () => void;
  onOpenSleepTracker?: () => void;
}

export const MilestonesCard: React.FC<MilestonesCardProps> = ({
  record,
  onUpdateRecord,
  examDate = "2026-12-16",
  examReminderTitle = "Prepare for DSA midterm",
  isSaving = false,
  todayDateStr,
  onGoToPrevDay,
  onGoToNextDay,
  onGoToToday,
  onOpenDatesheet,
  onOpenSleepTracker
}) => {
  const currentMLDay = record.mlDayNumber || 1;
  const currentRustDay = record.rustDayNumber || 1;
  const mlPlan = getMLPlanForDay(currentMLDay);
  const rustPlan = getRustPlanForDay(currentRustDay);

  // Day relative status
  const today = todayDateStr || getTodayDateString();
  const isToday = record.date === today;
  const tomorrowStr = addDaysToDateStr(today, 1);
  const isTomorrow = record.date === tomorrowStr;
  const isUpcoming = record.date > today;
  const isPast = record.date < today;

  // Countdown relative to the viewed day
  const daysUntilExam = getDaysUntilExam(examDate, record.date);
  const examToday = getExamEventOnDate(record.date);
  const nextExam = getNextUpcomingExam(record.date);
  const waterBottles = record.waterBottles ?? 0;

  // Day halves calculation from sleep schedule
  const dayHalves = calculateDayHalves(record.sleepStartTime, record.sleepEndTime, record.date);

  // Expandable syllabus details for preparation
  const [showMLDetails, setShowMLDetails] = useState(false);
  const [showRustDetails, setShowRustDetails] = useState(false);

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

  // Sitting state & handlers (4-6 hr target, 40 points)
  const sittingMinutes = record.sittingMinutes || 0;
  const isSittingDone = Boolean(record.sittingCompleted || sittingMinutes >= 240);

  const toggleSitting = () => {
    playAppleHapticChime();
    const next = !isSittingDone;
    if (next) triggerConfetti();
    onUpdateRecord({
      sittingCompleted: next,
      sittingMinutes: next ? Math.max(240, sittingMinutes) : 0
    });
  };

  const addSittingMinutes = (mins: number) => {
    playAppleHapticChime();
    const next = Math.max(0, sittingMinutes + mins);
    const nextDone = next >= 240;
    if (nextDone && !isSittingDone) triggerConfetti();
    onUpdateRecord({
      sittingMinutes: next,
      sittingCompleted: nextDone
    });
  };

  const toggleExamCheck = () => {
    playAppleHapticChime();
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

  // Daily Score calculation (Allotted points out of 100)
  const dailyScore = calculateDailyScore(record);

  // Completion calculation for this record (6 core scoring tasks + custom)
  const completedCount = [
    record.mlCompleted,
    record.rustCompleted,
    isSittingDone,
    record.collegeCompleted,
    record.gymCompleted,
    waterBottles >= 4,
    ...(record.customMilestones || []).map((m) => m.completed)
  ].filter(Boolean).length;
  const coreTasksTotal = 6;
  const totalCount = coreTasksTotal + (record.customMilestones?.length || 0);
  const progressPercent = Math.round((dailyScore.totalScore / 100) * 100);

  // Formatted labels
  const mlDurationText = mlPlan ? formatMinutesToHours(mlPlan.minutes) : "2h 45m";
  const mlVideosText = mlPlan ? `Video ${mlPlan.startVid}-${mlPlan.endVid}` : `Day ${currentMLDay}`;
  const rustTitleText = rustPlan ? `Rust Systems (Day ${currentRustDay})` : "Rust Systems Practice";
  const rustSubtitleText = rustPlan ? rustPlan.summary : "Ownership, borrowing & systems programming";

  const formattedDate = (() => {
    try {
      const d = parseDateKey(record.date);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    } catch {
      return formatNiceDate(record.date);
    }
  })();

  return (
    <div className="bg-white dark:bg-[#121214] rounded-3xl p-5 sm:p-6 shadow-sm border border-zinc-200/80 dark:border-zinc-800/80 space-y-5 transition-colors">
      {/* Title Header: Day in bold and Date in small grey */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {getDayOfWeekName(record.date) || "Today"}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 dark:text-zinc-500 font-normal mt-0.5">
            {formattedDate}
          </p>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-[11px] font-semibold">
          <Clock className="w-3 h-3" />
          <span>7:00 AM Allotment</span>
        </div>
      </div>

      {/* Progress Bar & Completion Indicator */}
      <div className="bg-zinc-50/80 dark:bg-zinc-900/40 rounded-2xl p-3.5 border border-zinc-200/60 dark:border-zinc-800/60 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
            {dailyScore.totalScore >= 100 ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-blue-500" />
            )}
            <span>{dailyScore.totalScore} / 100 Points Allotted</span>
            <span className="text-[11px] font-normal text-zinc-400">({completedCount} of {totalCount} done)</span>
          </span>
          <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
              {dailyScore.label}
            </span>
            <span>{dailyScore.totalScore}%</span>
          </span>
        </div>

        <div className="w-full h-2.5 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              dailyScore.totalScore >= 100
                ? "bg-emerald-500"
                : dailyScore.totalScore >= 70
                ? "bg-blue-600"
                : dailyScore.totalScore > 0
                ? "bg-amber-500"
                : "bg-transparent"
            }`}
            style={{ width: `${Math.min(100, dailyScore.totalScore)}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-0.5">
          <span>ML (30) • Rust (10) • Sit 4-6h (40) • Col (10) • Gym (6) • Water (4)</span>
          <span className="font-medium text-zinc-500">Allotted 7 AM</span>
        </div>

        {isUpcoming && completedCount > 0 && (
          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 pt-0.5 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 fill-emerald-500 text-emerald-500" />
            <span>Ahead of schedule! Completed milestones count toward your streak &amp; week consistency.</span>
          </p>
        )}
      </div>

      {/* Milestones List */}
      <div className="space-y-2.5">
        {/* 1. Machine Learning */}
        <div
          className={`w-full rounded-2xl transition-all border ${
            record.mlCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div
            onClick={toggleML}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleML(); }}
            className="p-3.5 sm:p-4 flex items-center justify-between cursor-pointer gap-2"
          >
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                  record.mlCompleted
                    ? "bg-[#1e3a8a] text-white shadow-sm"
                    : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                }`}
              >
                {record.mlCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                    Machine Learning ({mlVideosText})
                  </h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                    30 pts
                  </span>
                </div>
                <p className={`text-xs mt-0.5 font-medium break-words ${
                  record.mlCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
                }`}>
                  {record.mlCompleted ? `Done (+30 pts): ${mlDurationText}` : `Target: ${mlDurationText}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowMLDetails(!showMLDetails);
              }}
              title="View topics breakdown"
              className="px-2 py-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors flex items-center gap-1 flex-shrink-0"
            >
              <span>{showMLDetails ? "Hide" : "Topics"}</span>
            </button>
          </div>

          {/* Topics Preview / Breakdown to Prepare for Upcoming Days */}
          {mlPlan && (
            <div className={`px-4 pb-3.5 pt-0 text-xs border-t border-zinc-200/40 dark:border-zinc-800/40 mt-1 transition-all ${
              showMLDetails ? "block" : "hidden sm:block"
            }`}>
              <div className="pt-2 text-zinc-600 dark:text-zinc-300 flex items-start gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                <span className="break-words">
                  <strong className="font-semibold text-zinc-800 dark:text-zinc-200">Topics to prepare:</strong> {mlPlan.topics}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 2. Secondary Track / Rust Learning (10 pts) */}
        <div
          className={`w-full rounded-2xl transition-all border ${
            record.rustCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div
            onClick={toggleRust}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleRust(); }}
            className="p-3.5 sm:p-4 flex items-center justify-between cursor-pointer gap-2"
          >
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                  record.rustCompleted
                    ? "bg-[#1e3a8a] text-white shadow-sm"
                    : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                }`}
              >
                {record.rustCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                    {rustTitleText}
                  </h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                    10 pts
                  </span>
                </div>
                <p className={`text-xs mt-0.5 font-medium break-words ${
                  record.rustCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                }`}>
                  {record.rustCompleted ? "Completed (+10 pts)" : rustSubtitleText}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowRustDetails(!showRustDetails);
              }}
              title="View lesson details"
              className="px-2 py-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors flex items-center gap-1 flex-shrink-0"
            >
              <span>{showRustDetails ? "Hide" : "Lessons"}</span>
            </button>
          </div>

          {/* Rust Lessons List to Prepare for Upcoming Days */}
          {rustPlan && (
            <div className={`px-4 pb-3.5 pt-0 text-xs border-t border-zinc-200/40 dark:border-zinc-800/40 mt-1 transition-all ${
              showRustDetails ? "block" : "hidden sm:block"
            }`}>
              <div className="pt-2 text-zinc-600 dark:text-zinc-300 space-y-1">
                {rustPlan.lessons.map((lesson) => (
                  <div key={lesson.id} className="flex items-start gap-1.5">
                    <span className="font-mono text-[11px] text-zinc-400 flex-shrink-0 mt-0.5">
                      [{lesson.timeRange}]
                    </span>
                    <span className="break-words">
                      <strong className="font-semibold text-zinc-800 dark:text-zinc-200">{lesson.title}:</strong> {lesson.description}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Sit Empty 4-6 Hours (40 pts) */}
        <div
          className={`w-full rounded-2xl transition-all border ${
            isSittingDone
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div
            onClick={toggleSitting}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleSitting(); }}
            className="p-3.5 sm:p-4 flex items-center justify-between cursor-pointer gap-2"
          >
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                  isSittingDone
                    ? "bg-[#1e3a8a] text-white shadow-sm"
                    : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                }`}
              >
                {isSittingDone && <Check className="w-4 h-4 stroke-[2.5]" />}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                    Sit Empty 4-6 Hours (Deep Work)
                  </h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                    40 pts
                  </span>
                </div>
                <p className={`text-xs mt-0.5 font-medium break-words ${
                  isSittingDone ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
                }`}>
                  {formatMinutesToHours(sittingMinutes)} logged • {sittingMinutes >= 240 ? "Target 4-6h achieved (+40 pts)" : "Target 4-6h deep focus (240m baseline)"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => addSittingMinutes(30)}
                className="px-2 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-lg hairline-border bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
                title="Add 30 minutes sitting"
              >
                +30m
              </button>
              <button
                type="button"
                onClick={() => addSittingMinutes(60)}
                className="px-2 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-lg hairline-border bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
                title="Add 1 hour sitting"
              >
                +1h
              </button>
            </div>
          </div>
        </div>

        {/* 4. Study for College (10 pts) */}
        <div
          onClick={toggleCollege}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleCollege(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer gap-2 ${
            record.collegeCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                record.collegeCompleted
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {record.collegeCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                  College Studies
                </h3>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                  10 pts
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium break-words">
                OS Notes Revision (1 Hour Target daily)
              </p>
            </div>
          </div>
        </div>

        {/* 5. Go to Gym (6 pts) */}
        <div
          onClick={toggleGym}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleGym(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer gap-2 ${
            record.gymCompleted
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                record.gymCompleted
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {record.gymCompleted && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                  Gym Workout
                </h3>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                  6 pts
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium break-words">
                Upper Body &amp; Cardio Training
              </p>
            </div>
          </div>
        </div>

        {/* 6. Drink Water (4 pts) */}
        <div
          onClick={cycleWaterBottles}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") cycleWaterBottles(); }}
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer gap-2 ${
            waterBottles >= 4
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                waterBottles >= 4
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {waterBottles >= 4 && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                  Drink Water (2 Liters)
                </h3>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                  4 pts
                </span>
              </div>
              <p className={`text-xs mt-0.5 font-medium break-words ${
                waterBottles >= 4 ? "text-emerald-600 dark:text-emerald-400" : "text-blue-600 dark:text-blue-400"
              }`}>
                {waterBottles}/4 Bottles logged (1 pt per bottle)
              </p>
            </div>
          </div>

          <span className="text-[11px] font-medium text-zinc-400 px-2 py-0.5 rounded-full bg-black/[0.03] dark:bg-white/[0.04] flex-shrink-0">
            Tap to log +1
          </span>
        </div>

        {/* 6. Reminder: Exam Schedule & Upcoming Milestones */}
        <div
          className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all gap-2 ${
            isExamTaskChecked
              ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
              : examToday
              ? "bg-red-50/60 dark:bg-red-950/20 hover:bg-red-100/60 dark:hover:bg-red-900/30 border border-red-200/80 dark:border-red-900/50"
              : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
          }`}
        >
          <div
            onClick={toggleExamCheck}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleExamCheck(); }}
            className="flex items-start gap-3.5 min-w-0 flex-1 cursor-pointer"
          >
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                isExamTaskChecked
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : examToday
                  ? "border-2 border-red-400 bg-white dark:bg-zinc-900"
                  : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
              }`}
            >
              {isExamTaskChecked && <Check className="w-4 h-4 stroke-[2.5]" />}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words flex items-center gap-2 flex-wrap">
                <span>
                  {examToday
                    ? `Today's Exam: ${examToday.code} (${examToday.subject})`
                    : nextExam.event
                    ? `Next Exam: ${nextExam.event.code} (${nextExam.daysRemaining === 1 ? "Tomorrow" : `in ${nextExam.daysRemaining}d`})`
                    : `Reminder: Exam in ${daysUntilExam} Days`}
                </span>
                {examToday && (
                  <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-red-600 text-white uppercase flex-shrink-0">
                    Today
                  </span>
                )}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium break-words">
                {examToday
                  ? `${examToday.description} (Tap to mark revision done)`
                  : nextExam.event
                  ? `${nextExam.event.date} • ${nextExam.event.description}`
                  : examReminderTitle}
              </p>
            </div>
          </div>

          {onOpenDatesheet && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDatesheet();
              }}
              title="Open full Exam Datesheet & Calendar"
              className="ml-2 px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors flex items-center gap-1 text-xs font-semibold flex-shrink-0"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Datesheet</span>
            </button>
          )}
        </div>

        {/* Any custom milestones added by user */}
        {(record.customMilestones || []).map((item) => (
          <div
            key={item.id}
            onClick={() => handleToggleCustom(item.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleToggleCustom(item.id); }}
            className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group gap-2 ${
              item.completed
                ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800/70"
            }`}
          >
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                  item.completed
                    ? "bg-[#1e3a8a] text-white shadow-sm"
                    : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                }`}
              >
                {item.completed && <Check className="w-4 h-4 stroke-[2.5]" />}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                  {item.title}
                </h3>
                {item.subtitle && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium break-words">
                    {item.subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => handleDeleteCustom(item.id, e)}
              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-zinc-400 hover:text-red-500 transition-opacity flex-shrink-0"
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

      {/* Night Schedule & Day Halves Summary Card */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50/80 via-purple-50/60 to-indigo-50/80 dark:from-indigo-950/30 dark:via-purple-950/20 dark:to-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/40 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs shadow-sm">
              🌙
            </div>
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <span>Night Schedule &amp; Day Halves</span>
              </h4>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {record.sleepStartTime || record.sleepEndTime
                  ? `Slept ${dayHalves.bedtimeStr} → Woke ${dayHalves.wakeTimeStr} (${dayHalves.sleepDurationFormatted} sleep)`
                  : `Default wake 07:00 AM • Day split into 2 × ${formatDurationHM(dayHalves.halfAwakeMinutes)} halves`}
              </p>
            </div>
          </div>

          {onOpenSleepTracker && (
            <button
              type="button"
              onClick={onOpenSleepTracker}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95 transition-all shadow-sm flex items-center gap-1"
            >
              <Moon className="w-3 h-3" />
              <span>Record Sleep</span>
            </button>
          )}
        </div>

        {/* 2 Halves Visual Timeline */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-indigo-100 dark:border-indigo-950 space-y-0.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
              <span>First Half</span>
              <span className="flex items-center gap-0.5">
                <Bell className="w-2.5 h-2.5 text-amber-500" />
                <span>{dayHalves.halfTimeStr}</span>
              </span>
            </div>
            <p className="font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {dayHalves.firstHalfWindow}
            </p>
            <p className="text-[10px] text-zinc-400">
              Push notification at {dayHalves.halfTimeStr}
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-indigo-100 dark:border-indigo-950 space-y-0.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-purple-600 dark:text-purple-400">
              <span>Second Half</span>
              <span>🌙 Bedtime</span>
            </div>
            <p className="font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {dayHalves.secondHalfWindow}
            </p>
            <p className="text-[10px] text-zinc-400">
              Log before going to sleep
            </p>
          </div>
        </div>
      </div>

      {/* Logs section matching screenshot with exact Day Halves calculated */}
      <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
        {/* First Half Log */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <span>First Half Log</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900/40">
                {dayHalves.firstHalfWindow}
              </span>
            </label>
            {(record.firstHalfLog || record.syllabusNotes) && (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                <Check className="w-3 h-3" />
                <span>Logged</span>
              </span>
            )}
          </div>
          <textarea
            rows={2}
            value={record.firstHalfLog || record.syllabusNotes || ""}
            onChange={(e) => onUpdateRecord({
              firstHalfLog: e.target.value,
              syllabusNotes: e.target.value
            })}
            placeholder="Note what you achieved in the morning / first half..."
            className="w-full text-xs rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
          />
        </div>

        {/* Second Half Log */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <span>Second Half Log</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-200/60 dark:border-purple-900/40">
                {dayHalves.secondHalfWindow}
              </span>
            </label>
            {(record.secondHalfLog || record.sittingNotes) && (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                <Check className="w-3 h-3" />
                <span>Logged</span>
              </span>
            )}
          </div>
          <textarea
            rows={2}
            value={record.secondHalfLog || record.sittingNotes || ""}
            onChange={(e) => onUpdateRecord({
              secondHalfLog: e.target.value,
              sittingNotes: e.target.value
            })}
            placeholder="Log your afternoon progress, learning, or review before sleep..."
            className="w-full text-xs rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
          />
        </div>
      </div>

      {/* Auto-saving indicator at bottom right */}
      <div className="flex items-center justify-end gap-1.5 pt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
        <span className={`w-2 h-2 rounded-full ${
          isSaving ? "bg-amber-400 animate-ping" : "bg-blue-400/80"
        }`} />
        <span>{isSaving ? "Syncing..." : "Auto-saving..."}</span>
      </div>
    </div>
  );
};
