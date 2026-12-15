"use client";

import React, { useState } from "react";
import {
  Check,
  Plus,
  Trash2,
  Droplets,
  Dumbbell,
  BookOpen,
  Bell,
  Sparkles,
  Info,
  Calendar,
  Flame,
  Moon,
  Sun,
  ExternalLink
} from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord, CustomMilestoneItem } from "@/types/tracker";
import { getMLPlanForDay, getRustPlanForDay, NUMPY_PANDAS_DAYS, TOTAL_ML_DAYS, isMLActiveOnDate, isPostExamDate } from "@/data/syllabus";
import { getExamSubjectUnits } from "@/data/collegeStudyPlan";
import { formatMinutesToHours, getDaysUntilExam, calculateDailyScore } from "@/lib/scoring";
import { playAppleHapticChime } from "@/lib/notifications";
import { formatDurationHM } from "@/lib/sleepSchedule";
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
  isSleeping?: boolean;
  onDeleteSleepRecord?: (dateStr: string) => void;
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
  onOpenSleepTracker,
  isSleeping = false,
  onDeleteSleepRecord
}) => {
  const currentMLDay = record.mlDayNumber || 1;
  const currentRustDay = record.rustDayNumber || 1;
  const isPostExam = isPostExamDate(record.date);
  const isMLScheduled = isMLActiveOnDate(record.date);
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
      collegeSkipped: false,
      ...(!isPostExam ? { examUnitsCompleted: next ? [1, 2, 3, 4] : [] } : {})
    });
  };

  const completedUnits = record.examUnitsCompleted || [];
  const toggleExamUnit = (unitNum: number) => {
    playAppleHapticChime();
    const exists = completedUnits.includes(unitNum);
    const nextUnits = exists
      ? completedUnits.filter((u) => u !== unitNum)
      : [...completedUnits, unitNum].sort((a, b) => a - b);
    const allDone = nextUnits.length >= 4;
    if (allDone) triggerConfetti();
    onUpdateRecord({
      examUnitsCompleted: nextUnits,
      collegeCompleted: allDone,
      collegeMinutes: allDone ? Math.max(60, record.collegeMinutes || 0) : nextUnits.length * 15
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
  const mlVideosText = mlPlan
    ? (mlPlan.phase === "foundation"
        ? `${mlPlan.badge || "Foundation"} • Day ${currentMLDay} of ${NUMPY_PANDAS_DAYS}`
        : `AAML • Video ${mlPlan.startVid}-${mlPlan.endVid}`)
    : `Day ${currentMLDay}`;
  const mlHeaderTitle = mlPlan
    ? (mlPlan.phase === "foundation" ? mlPlan.title : `Machine Learning: ${mlPlan.title}`)
    : `Machine Learning (${mlVideosText})`;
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

  const mlCardElement = (
    <div
      className={`w-full rounded-2xl transition-all border ${
        record.mlCompleted
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : !isMLScheduled
          ? "bg-zinc-50/30 dark:bg-zinc-900/20 border-zinc-200/50 dark:border-zinc-800/50 opacity-75 hover:opacity-100"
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
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                {mlHeaderTitle}
              </h3>
              {mlPlan?.badge && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                  {mlPlan.badge}
                </span>
              )}
              {!isMLScheduled && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  Starts Dec 27
                </span>
              )}
            </div>
            <p className={`text-xs mt-0.5 font-medium break-words ${
              record.mlCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
            }`}>
              {record.mlCompleted
                ? `Done (+30 pts): ${mlDurationText}`
                : !isMLScheduled
                ? `Queued after Dec 26 exams • Target: ${mlDurationText}`
                : `Target: ${mlDurationText}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {mlPlan?.videoUrl && (
            <a
              href={mlPlan.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Open ${mlPlan.title} on YouTube`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold shadow-sm transition-all"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
              <span className="hidden sm:inline">Watch</span>
            </a>
          )}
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
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
            30 pts
          </span>
        </div>
      </div>

      {/* Topics Preview / Breakdown to Prepare for Upcoming Days */}
      {mlPlan && (
        <div className={`px-4 pb-3.5 pt-0 text-xs border-t border-zinc-200/40 dark:border-zinc-800/40 mt-1 transition-all ${
          showMLDetails ? "block" : isMLScheduled ? "hidden sm:block" : "hidden"
        }`}>
          <div className="pt-2.5 space-y-2 text-zinc-600 dark:text-zinc-300">
            <div className="flex items-start gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
              <span className="break-words">
                <strong className="font-semibold text-zinc-800 dark:text-zinc-200">Topics to prepare:</strong> {mlPlan.topics}
              </span>
            </div>
            {mlPlan.videoUrl && (
              <div className="flex items-center gap-2 pt-0.5">
                <a
                  href={mlPlan.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:underline font-medium text-[11px]"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{mlPlan.title}</span>
                </a>
                {mlPlan.playlistUrl && (
                  <>
                    <span className="text-zinc-300 dark:text-zinc-700">•</span>
                    <a
                      href={mlPlan.playlistUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 underline text-[11px]"
                    >
                      {mlPlan.phase === "foundation" ? "CampusX Foundation Playlist" : "CampusX 100 Days of ML Playlist"}
                    </a>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const activeExamForUnits = examToday || nextExam.event;
  const examSubjectData = getExamSubjectUnits(activeExamForUnits?.code);
  const isAllUnitsDone = Boolean(record.collegeCompleted || completedUnits.length >= 4);

  const rustCardElement = (
    <div
      className={`w-full rounded-2xl transition-all border ${
        record.rustCompleted
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : !isPostExam
          ? "bg-zinc-50/30 dark:bg-zinc-900/20 border-zinc-200/50 dark:border-zinc-800/50 opacity-75 hover:opacity-100"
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
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                {rustTitleText}
              </h3>
              {!isPostExam && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  Starts Dec 27
                </span>
              )}
            </div>
            <p className={`text-xs mt-0.5 font-medium break-words ${
              record.rustCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
            }`}>
              {record.rustCompleted
                ? "Completed (+10 pts)"
                : !isPostExam
                ? `Shifted after Dec 26 exams • ${rustSubtitleText}`
                : rustSubtitleText}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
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
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
            10 pts
          </span>
        </div>
      </div>

      {/* Rust Lessons List to Prepare for Upcoming Days */}
      {rustPlan && (
        <div className={`px-4 pb-3.5 pt-0 text-xs border-t border-zinc-200/40 dark:border-zinc-800/40 mt-1 transition-all ${
          showRustDetails ? "block" : isPostExam ? "hidden sm:block" : "hidden"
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
  );

  const sittingCardElement = (
    <div
      className={`w-full rounded-2xl transition-all border ${
        isSittingDone
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : !isPostExam
          ? "bg-zinc-50/30 dark:bg-zinc-900/20 border-zinc-200/50 dark:border-zinc-800/50 opacity-75 hover:opacity-100"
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
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                Sit Empty 4-6 Hours (Deep Work)
              </h3>
              {!isPostExam && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  Starts Dec 27
                </span>
              )}
            </div>
            <p className={`text-xs mt-0.5 font-medium break-words ${
              isSittingDone ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
            }`}>
              {formatMinutesToHours(sittingMinutes)} logged • {sittingMinutes >= 240 ? "Target 4-6h achieved (+40 pts)" : "Target 4-6h deep focus (240m baseline)"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-1.5">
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
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
            40 pts
          </span>
        </div>
      </div>
    </div>
  );

  const gymCardElement = (
    <div
      onClick={toggleGym}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleGym(); }}
      className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer gap-2 ${
        record.gymCompleted
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : !isPostExam
          ? "bg-zinc-50/30 dark:bg-zinc-900/20 border border-zinc-200/50 dark:border-zinc-800/50 opacity-75 hover:opacity-100"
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
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
              Gym Workout
            </h3>
            {!isPostExam && (
              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                Starts Dec 27
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium break-words">
            Upper Body &amp; Cardio Training
          </p>
        </div>
      </div>

      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 flex-shrink-0">
        6 pts
      </span>
    </div>
  );

  return (
    <div className="bg-white dark:bg-[#121214] rounded-3xl p-5 sm:p-6 shadow-sm border border-zinc-200/80 dark:border-zinc-800/80 space-y-5 transition-colors">
      {/* Title Header: Day in bold and Date in small grey */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          {getDayOfWeekName(record.date) || "Today"}
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 dark:text-zinc-500 font-normal mt-0.5">
          {formattedDate}
        </p>
      </div>

      {/* Progress Bar & Completion Indicator */}
      <div className="bg-zinc-50/80 dark:bg-zinc-900/40 rounded-2xl p-3.5 border border-zinc-200/60 dark:border-zinc-800/60 space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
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
          <span className="font-mono text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 flex-shrink-0">
            {dailyScore.totalScore}%
          </span>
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
        {!isPostExam ? (
          /* EXAM FOCUS MODE (<= Dec 26): College Exam Whole Units (90 pts) + Water (10 pts) */
          <>
            <div
              className={`w-full rounded-2xl transition-all border ${
                isAllUnitsDone
                  ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                  : examToday
                  ? "bg-red-50/40 dark:bg-red-950/15 border-red-200/80 dark:border-red-900/50"
                  : "bg-zinc-50/50 dark:bg-zinc-900/30 border-zinc-200/70 dark:border-zinc-800/70"
              }`}
            >
              <div
                onClick={toggleCollege}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleCollege(); }}
                className="p-3.5 sm:p-4 flex items-center justify-between cursor-pointer gap-2"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                      isAllUnitsDone
                        ? "bg-[#1e3a8a] text-white shadow-sm"
                        : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                    }`}
                  >
                    {isAllUnitsDone && <Check className="w-4 h-4 stroke-[2.5]" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                        {activeExamForUnits
                          ? `Exam Focus: ${activeExamForUnits.code} — All 4 Units`
                          : "College Exam: All 4 Units"}
                      </h3>
                      {examToday ? (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-red-600 text-white uppercase">
                          Exam Today
                        </span>
                      ) : activeExamForUnits ? (
                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                          {nextExam.daysRemaining === 1 ? "Tomorrow" : `in ${nextExam.daysRemaining}d`} ({activeExamForUnits.date.slice(5)})
                        </span>
                      ) : null}
                    </div>
                    <p className={`text-xs mt-0.5 font-medium break-words ${
                      isAllUnitsDone ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
                    }`}>
                      {examSubjectData.name} • {completedUnits.length}/4 Units covered ({Math.round((completedUnits.length / 4) * 90)}/90 pts)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {onOpenDatesheet && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenDatesheet();
                      }}
                      title="Open full Exam Datesheet & Calendar"
                      className="px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors flex items-center gap-1 text-xs font-semibold"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Datesheet</span>
                    </button>
                  )}
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                    90 pts
                  </span>
                </div>
              </div>

              {/* All 4 Units Checklist */}
              <div className="px-3.5 sm:px-4 pb-3.5 pt-2 border-t border-zinc-200/50 dark:border-zinc-800/50 space-y-2">
                {examSubjectData.units.map((u) => {
                  const isUnitDone = record.collegeCompleted || completedUnits.includes(u.unit);
                  return (
                    <div
                      key={u.unit}
                      onClick={() => toggleExamUnit(u.unit)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleExamUnit(u.unit); }}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                        isUnitDone
                          ? "bg-blue-50/70 dark:bg-blue-950/40 border-blue-200/80 dark:border-blue-800/60"
                          : "bg-white/80 dark:bg-zinc-900/50 border-zinc-200/70 dark:border-zinc-800/70 hover:border-zinc-300 dark:hover:border-zinc-700"
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                          isUnitDone
                            ? "bg-blue-600 text-white"
                            : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                        }`}
                      >
                        {isUnitDone && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-semibold ${isUnitDone ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"}`}>
                            Unit {u.unit}: {u.title}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-400 flex-shrink-0">
                            22.5 pts
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 break-words">
                          {u.topics}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* POST-EXAM MODE (>= Dec 27): ML, Rust, Sitting, College, Gym */
          <>
            {isMLScheduled && mlCardElement}
            {rustCardElement}
            {sittingCardElement}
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
                  <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                    College Studies
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium break-words">
                    OS Notes Revision (1 Hour Target daily)
                  </p>
                </div>
              </div>

              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 flex-shrink-0">
                10 pts
              </span>
            </div>
            {gymCardElement}
          </>
        )}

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
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                Drink Water (2 Liters)
              </h3>
              <p className={`text-xs mt-0.5 font-medium break-words ${
                waterBottles >= 4 ? "text-emerald-600 dark:text-emerald-400" : "text-blue-600 dark:text-blue-400"
              }`}>
                {waterBottles}/4 Bottles logged ({isPostExam ? "1 pt" : "2.5 pts"} per bottle)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-[11px] font-medium text-zinc-400 px-2 py-0.5 rounded-full bg-black/[0.03] dark:bg-white/[0.04]">
              Tap to log +1
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
              {isPostExam ? "4 pts" : "10 pts"}
            </span>
          </div>
        </div>

        {/* 6. Reminder: Exam Schedule & Upcoming Milestones (shown in Post-Exam mode; in Exam mode it's already at top) */}
        {isPostExam && (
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
                    ? `${examToday.type === "lab" ? "🔬 Lab Practical" : "Today's Exam"}: ${examToday.code} (${examToday.subject})`
                    : nextExam.event
                    ? `${nextExam.event.type === "lab" ? "🔬 Next Lab Practical" : "Next Exam"}: ${nextExam.event.code} (${nextExam.daysRemaining === 1 ? "Tomorrow" : `in ${nextExam.daysRemaining}d`})`
                    : `Reminder: Exam in ${daysUntilExam} Days`}
                </span>
                {examToday && (
                  <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded text-white uppercase flex-shrink-0 ${examToday.type === "lab" ? "bg-purple-600" : "bg-red-600"}`}>
                    {examToday.type === "lab" ? (examToday.shift || "Shift 2: 1:30-4:30 PM") : "Today"}
                  </span>
                )}
                {!examToday && nextExam.event && nextExam.event.shift && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                    {nextExam.event.shift}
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
        )}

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

        {/* Shifted After Dec 26 — placed at the really bottom before Dec 27 */}
        {!isPostExam && (
          <div className="pt-3 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-zinc-200/80 dark:bg-zinc-800/80" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Shifted After Dec 26 • Starts Dec 27
              </span>
              <div className="h-px flex-1 bg-zinc-200/80 dark:bg-zinc-800/80" />
            </div>
            {mlCardElement}
            {rustCardElement}
            {sittingCardElement}
            {gymCardElement}
          </div>
        )}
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

      {/* Night System & Sleep Result Summary */}
      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
        {isSleeping ? (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center animate-pulse">
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  Night Session Active (Sleeping...)
                </span>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  Tap when awake to start day &amp; schedule 4h phone alerts
                </p>
              </div>
            </div>
            {onOpenSleepTracker && (
              <button
                type="button"
                onClick={onOpenSleepTracker}
                className="px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-zinc-950 rounded-xl transition-colors active:scale-95 shadow-sm"
              >
                Woke Up
              </button>
            )}
          </div>
        ) : Boolean(record.sleepDurationMinutes || record.sleepEndTime) ? (
          <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-900/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    Night Result: {formatDurationHM(record.sleepDurationMinutes || 0)}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-mono">
                    {record.halfTime ? `Midday ${record.halfTime}` : "Tracked"}
                  </span>
                </div>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  4-hour phone reminders active • Auto-checks every 4h post-wake
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {onOpenSleepTracker && (
                <button
                  type="button"
                  onClick={onOpenSleepTracker}
                  className="px-2.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100/60 dark:hover:bg-indigo-900/40 rounded-lg transition-colors"
                >
                  View
                </button>
              )}
              {onDeleteSleepRecord && (
                <button
                  type="button"
                  onClick={() => {
                    playAppleHapticChime();
                    onDeleteSleepRecord(record.date);
                  }}
                  title="Delete sleep result"
                  className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenSleepTracker}
            className="w-full p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/40 border border-dashed border-zinc-200 dark:border-zinc-800 text-left flex items-center justify-between group hover:border-indigo-400/50 transition-colors"
          >
            <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
              <Moon className="w-4 h-4 text-indigo-500 group-hover:rotate-12 transition-transform" />
              <span className="text-xs font-medium">Night System &amp; Sleep Tracker</span>
            </div>
            <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
              Track Sleep (4h alerts) ➔
            </span>
          </button>
        )}
      </div>

      {/* Daily Notes / Half Logs Section */}
      <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
        {/* First Half Log */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <span>First Half Log</span>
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
