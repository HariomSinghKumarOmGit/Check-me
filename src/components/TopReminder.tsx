"use client";

import React, { useState, useEffect } from "react";
import { Bell, X, Calendar, Sparkles, ChevronRight, Flame, BookOpen, Lightbulb } from "lucide-react";
import { playAppleHapticChime } from "@/lib/notifications";
import { getNextUpcomingExam, getExamEventOnDate, ExamScheduleEvent } from "@/data/examSchedule";

interface TopReminderProps {
  examDate?: string;
  reminderTitle?: string;
  isDismissed?: boolean;
  onDismiss: () => void;
  dateStr: string;
  onOpenDatesheet?: () => void;
}

export const TopReminder: React.FC<TopReminderProps> = ({
  isDismissed = false,
  onDismiss,
  dateStr,
  onOpenDatesheet
}) => {
  const [isClosing, setIsClosing] = useState(false);
  const [localDismissed, setLocalDismissed] = useState(false);

  // Sync with localStorage check so reload never shows cut reminder on the same date
  useEffect(() => {
    if (typeof window !== "undefined") {
      const isLocallyCut = localStorage.getItem(`check_me_dismissed_reminder_${dateStr}`) === "true";
      setLocalDismissed(isLocallyCut);
    }
  }, [dateStr]);

  // Compute dynamic exam info from the official schedule
  const eventToday = getExamEventOnDate(dateStr);
  const nextInfo = getNextUpcomingExam(dateStr);

  const activeEvent: ExamScheduleEvent | null = eventToday || nextInfo.event;

  if (isDismissed || localDismissed) {
    return null;
  }

  const handleCut = (e: React.MouseEvent) => {
    e.stopPropagation();
    // 1. Immediately store in localStorage so any quick reload keeps it cut for today
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(`check_me_dismissed_reminder_${dateStr}`, "true");
      } catch (err) {
        console.error("Failed to save dismissal to localStorage:", err);
      }
    }
    setLocalDismissed(true);
    playAppleHapticChime();

    // 2. Animate out smoothly and persist in parent state
    setIsClosing(true);
    setTimeout(() => {
      onDismiss();
      setIsClosing(false);
    }, 200);
  };

  const isLab = Boolean(eventToday && eventToday.type === "lab");
  const isHoliday = Boolean(eventToday && eventToday.type === "holiday");
  const isExamToday = Boolean(eventToday && eventToday.type !== "holiday" && eventToday.type !== "lab");

  let badgeText = "Exam Reminder";
  let titleText = "Stay consistent with your goals";
  let subText = "Keep up the daily momentum!";

  if (isLab && eventToday) {
    badgeText = "Today's Lab Practical (Shift 2: 1:30 - 4:30 PM)";
    titleText = `${eventToday.code} — ${eventToday.subject}`;
    subText = `${eventToday.description}${eventToday.examiner ? ` • Examiner: ${eventToday.examiner}` : ""}`;
  } else if (isExamToday && eventToday) {
    badgeText = "Today's Exam";
    titleText = `${eventToday.code} — ${eventToday.subject}`;
    subText = eventToday.description;
  } else if (isHoliday) {
    badgeText = "College Holidays";
    titleText = "Final Exam Preparation Period";
    subText = "Deep work and revisions active.";
  } else if (nextInfo.event) {
    const days = nextInfo.daysRemaining;
    const dayWord = days === 1 ? "Tomorrow" : `in ${days} days`;
    badgeText = `Next: ${nextInfo.event.code} (${dayWord})`;
    titleText = `Upcoming: ${nextInfo.event.subject} (${nextInfo.event.date})`;
    subText = nextInfo.event.description;
  }

  // Get specific study tips & high-yield topics for this exam
  const studyTips = activeEvent?.studyTips || [];
  const keyFormula = activeEvent?.keyFormulaOrConcept;
  const highYieldTopics = activeEvent?.highYieldTopics || [];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border transition-all duration-300 p-3.5 sm:p-4 shadow-sm backdrop-blur-sm ${
        isExamToday
          ? "border-red-300 dark:border-red-900/60 bg-gradient-to-r from-red-50/95 via-rose-50/70 to-orange-50/90 dark:from-red-950/40 dark:via-rose-950/25 dark:to-orange-950/30"
          : nextInfo.event && nextInfo.daysRemaining === 1
          ? "border-amber-300 dark:border-amber-900/60 bg-gradient-to-r from-amber-50/95 via-yellow-50/70 to-orange-50/90 dark:from-amber-950/40 dark:via-yellow-950/25 dark:to-orange-950/30"
          : "border-blue-200/70 dark:border-blue-900/50 bg-gradient-to-r from-blue-50/90 via-indigo-50/50 to-blue-50/90 dark:from-blue-950/40 dark:via-indigo-950/20 dark:to-blue-950/40"
      } ${
        isClosing ? "opacity-0 scale-95 -translate-y-2" : "opacity-100 scale-100 translate-y-0"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
              isExamToday
                ? "bg-red-600/10 dark:bg-red-400/15 text-red-600 dark:text-red-400"
                : nextInfo.event && nextInfo.daysRemaining === 1
                ? "bg-amber-600/10 dark:bg-amber-400/15 text-amber-600 dark:text-amber-400"
                : "bg-blue-600/10 dark:bg-blue-400/15 text-blue-600 dark:text-blue-400"
            }`}
          >
            {isExamToday ? (
              <Flame className="w-4 h-4 stroke-[2]" />
            ) : nextInfo.event && nextInfo.daysRemaining === 1 ? (
              <Lightbulb className="w-4 h-4 stroke-[2]" />
            ) : (
              <Bell className="w-4 h-4 stroke-[2]" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  isExamToday
                    ? "text-red-700 dark:text-red-300"
                    : nextInfo.event && nextInfo.daysRemaining === 1
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-blue-700 dark:text-blue-300"
                }`}
              >
                {badgeText}
              </span>

              {isExamToday ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-600 text-white animate-pulse">
                  <Sparkles className="w-3 h-3" />
                  Live Today
                </span>
              ) : nextInfo.event ? (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    nextInfo.daysRemaining === 1
                      ? "bg-amber-600/15 dark:bg-amber-400/20 text-amber-800 dark:text-amber-200"
                      : "bg-blue-600/10 dark:bg-blue-400/15 text-blue-700 dark:text-blue-300"
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  {nextInfo.daysRemaining === 1 ? "Exam Tomorrow" : `Exam in ${nextInfo.daysRemaining} Days`}
                </span>
              ) : null}
            </div>

            <p className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100 mt-0.5">
              {titleText}
            </p>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 line-clamp-2">
              {subText}
            </p>

            {/* Specific Exam High-Yield Stuff & Tips */}
            {activeEvent && studyTips.length > 0 && (
              <div className="mt-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
                  <BookOpen className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                  <span>Key stuff to revise for {activeEvent.code}:</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {studyTips.map((tip, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] px-2 py-0.5 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 font-medium"
                    >
                      • {tip}
                    </span>
                  ))}
                </div>

                {keyFormula && (
                  <div className="text-[11px] font-mono p-1.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.05] text-zinc-700 dark:text-zinc-300 border border-black/[0.04] dark:border-white/[0.04] truncate">
                    <span className="font-sans font-bold text-zinc-900 dark:text-zinc-100 mr-1.5">💡 Core:</span>
                    {keyFormula}
                  </div>
                )}

                {highYieldTopics.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap pt-0.5">
                    <span className="text-[10px] font-semibold uppercase text-zinc-400">Must Know:</span>
                    {highYieldTopics.map((topic, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Datesheet modal button */}
            {onOpenDatesheet && (
              <button
                type="button"
                onClick={onOpenDatesheet}
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>View Full Exam Datesheet &amp; Schedule</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Cut / Dismiss button */}
        <button
          type="button"
          onClick={handleCut}
          title="Cut reminder for today (reminds you tomorrow automatically)"
          className="group relative -mr-1 -mt-1 p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors flex-shrink-0"
        >
          <X className="w-4 h-4 stroke-[2]" />
          <span className="sr-only">Cut reminder for today</span>
        </button>
      </div>

      <div className="mt-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400">
        <span>Click ✕ to cut for today</span>
        <span>Reminds tomorrow automatically</span>
      </div>
    </div>
  );
};
