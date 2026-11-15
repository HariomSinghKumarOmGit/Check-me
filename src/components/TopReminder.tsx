"use client";

import React, { useState } from "react";
import { Bell, X, Calendar, Sparkles, ChevronRight, Flame } from "lucide-react";
import { playAppleHapticChime } from "@/lib/notifications";
import { getNextUpcomingExam, getExamEventOnDate } from "@/data/examSchedule";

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

  // Compute dynamic exam info from the official schedule
  const eventToday = getExamEventOnDate(dateStr);
  const nextInfo = getNextUpcomingExam(dateStr);

  if (isDismissed) {
    return null;
  }

  const handleCut = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsClosing(true);
    playAppleHapticChime();
    setTimeout(() => {
      onDismiss();
      setIsClosing(false);
    }, 250);
  };

  const isExamToday = Boolean(eventToday && eventToday.type !== "holiday");
  const isHoliday = Boolean(eventToday && eventToday.type === "holiday");

  let badgeText = "Exam Reminder";
  let titleText = "Stay consistent with your goals";
  let subText = "Keep up the daily momentum!";

  if (isExamToday && eventToday) {
    badgeText = "Today's Exam";
    titleText = `${eventToday.code} — ${eventToday.subject}`;
    subText = `${eventToday.description} Review formulas & give your best!`;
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

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border transition-all duration-300 p-3.5 sm:p-4 shadow-sm backdrop-blur-sm ${
        isExamToday
          ? "border-red-300 dark:border-red-900/60 bg-gradient-to-r from-red-50/95 via-rose-50/60 to-orange-50/90 dark:from-red-950/40 dark:via-rose-950/20 dark:to-orange-950/30"
          : "border-blue-200/70 dark:border-blue-900/50 bg-gradient-to-r from-blue-50/90 via-indigo-50/50 to-blue-50/90 dark:from-blue-950/40 dark:via-indigo-950/20 dark:to-blue-950/40"
      } ${
        isClosing ? "opacity-0 scale-95 -translate-y-2" : "opacity-100 scale-100 translate-y-0"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
              isExamToday
                ? "bg-red-600/10 dark:bg-red-400/15 text-red-600 dark:text-red-400"
                : "bg-blue-600/10 dark:bg-blue-400/15 text-blue-600 dark:text-blue-400"
            }`}
          >
            {isExamToday ? <Flame className="w-4 h-4 stroke-[2]" /> : <Bell className="w-4 h-4 stroke-[2]" />}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  isExamToday ? "text-red-700 dark:text-red-300" : "text-blue-700 dark:text-blue-300"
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
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-600/10 dark:bg-blue-400/15 text-blue-700 dark:text-blue-300">
                  <Sparkles className="w-3 h-3" />
                  {nextInfo.daysRemaining === 1 ? "Exam Tomorrow" : `Exam in ${nextInfo.daysRemaining} Days`}
                </span>
              ) : null}
            </div>

            <p className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 mt-0.5 truncate">
              {titleText}
            </p>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2">
              {subText}
            </p>

            {/* Datesheet button */}
            {onOpenDatesheet && (
              <button
                type="button"
                onClick={onOpenDatesheet}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>View Full Exam Datesheet &amp; Calendar</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Cut / Dismiss button */}
        <button
          type="button"
          onClick={handleCut}
          title="Cut reminder for today (reminds you tomorrow)"
          className="group relative -mr-1 -mt-1 p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors flex-shrink-0"
        >
          <X className="w-4 h-4 stroke-[2]" />
          <span className="sr-only">Cut reminder</span>
        </button>
      </div>

      <div className="mt-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400">
        <span>Click ✕ to cut for today</span>
        <span>Every 4 hours check active</span>
      </div>
    </div>
  );
};
