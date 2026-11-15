"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react";

interface BottomBarProps {
  selectedDate: string;
  isToday: boolean;
  onGoToPrevDay: () => void;
  onGoToNextDay: () => void;
  onGoToToday: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  selectedDate,
  isToday,
  onGoToPrevDay,
  onGoToNextDay,
  onGoToToday
}) => {
  // Format date nicely: "Mon, 16 Nov"
  const formatDateLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr + "T00:00:00");
      return d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <footer className="fixed bottom-0 inset-x-0 z-30 pointer-events-none pb-5 px-4 flex justify-center">
      <div className="pointer-events-auto bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-xl border border-zinc-200/80 dark:border-zinc-800/80 shadow-[0_8px_30px_rgb(0,0,0,0.12)] rounded-full px-3 py-2 flex items-center gap-1 sm:gap-2 transition-all">
        {/* Previous Day Button */}
        <button
          type="button"
          onClick={onGoToPrevDay}
          title="Previous day (Past achievements)"
          aria-label="Previous day"
          className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition-all"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2]" />
        </button>

        {/* Current Date / Today Pill */}
        <button
          type="button"
          onClick={onGoToToday}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-tight transition-all active:scale-95 ${
            isToday
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/80 dark:hover:bg-zinc-700/80"
          }`}
        >
          <Calendar className="w-3.5 h-3.5 opacity-80" />
          <span>{isToday ? "Today" : formatDateLabel(selectedDate)}</span>
        </button>

        {/* Next Day Button (slide to next day / future goals) */}
        <button
          type="button"
          onClick={onGoToNextDay}
          title="Next day (Future goals)"
          aria-label="Next day"
          className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition-all"
        >
          <ChevronRight className="w-5 h-5 stroke-[2]" />
        </button>
      </div>
    </footer>
  );
};
