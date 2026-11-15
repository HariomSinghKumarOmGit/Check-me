"use client";

import React, { useState } from "react";
import { Bell, X, Calendar, Sparkles } from "lucide-react";
import { getDaysUntilExam } from "@/lib/scoring";
import { playAppleHapticChime } from "@/lib/notifications";

interface TopReminderProps {
  examDate?: string;
  reminderTitle?: string;
  isDismissed?: boolean;
  onDismiss: () => void;
  dateStr: string;
}

export const TopReminder: React.FC<TopReminderProps> = ({
  examDate = "2026-12-16",
  reminderTitle = "Prepare for DSA midterm",
  isDismissed = false,
  onDismiss,
  dateStr
}) => {
  const [isClosing, setIsClosing] = useState(false);
  const daysUntilExam = getDaysUntilExam(examDate);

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

  // Format exam date nicely
  let formattedExamDate = "16 Dec";
  try {
    const d = new Date(examDate + "T00:00:00");
    formattedExamDate = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    formattedExamDate = examDate;
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-blue-200/70 dark:border-blue-900/50 bg-gradient-to-r from-blue-50/90 via-indigo-50/50 to-blue-50/90 dark:from-blue-950/40 dark:via-indigo-950/20 dark:to-blue-950/40 p-3.5 sm:p-4 shadow-sm backdrop-blur-sm transition-all duration-300 ${
        isClosing ? "opacity-0 scale-95 -translate-y-2" : "opacity-100 scale-100 translate-y-0"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-blue-600/10 dark:bg-blue-400/15 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Bell className="w-4 h-4 stroke-[2]" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                Daily Reminder
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-600/10 dark:bg-blue-400/15 text-blue-700 dark:text-blue-300">
                <Sparkles className="w-3 h-3" />
                Exam in {daysUntilExam} {daysUntilExam === 1 ? "Day" : "Days"}
              </span>
            </div>

            <p className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 mt-0.5">
              {reminderTitle}
            </p>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1.5">
              <Calendar className="w-3 h-3 text-zinc-400" />
              Target Date: {formattedExamDate} • Stay focused and keep the streak alive!
            </p>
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

      <div className="mt-2.5 pt-2 border-t border-blue-200/40 dark:border-blue-900/30 flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400">
        <span>Click ✕ to cut for today</span>
        <span>Resets tomorrow automatically</span>
      </div>
    </div>
  );
};
