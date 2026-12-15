"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Calendar, ArrowRight } from "lucide-react";
import { formatNiceDate, getTodayDateString, addDaysToDateStr } from "@/lib/dateUtils";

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
  const todayStr = getTodayDateString();
  const tomorrowStr = addDaysToDateStr(todayStr, 1);
  const isTomorrow = selectedDate === tomorrowStr;
  const isUpcoming = selectedDate > todayStr;

  const getLabel = () => {
    if (isToday) return "Today";
    if (isTomorrow) return "Tomorrow";
    return formatNiceDate(selectedDate);
  };

  return (
    <footer className="fixed bottom-0 inset-x-0 z-30 pointer-events-none pb-[max(1.25rem,env(safe-area-inset-bottom))] px-4 flex justify-center">
      <nav
        aria-label="Day navigation"
        className="pointer-events-auto bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-xl border border-zinc-200/90 dark:border-zinc-800/90 shadow-[0_8px_30px_rgb(0,0,0,0.12)] rounded-full px-2 py-1.5 flex items-center gap-1.5 sm:gap-2 transition-all"
      >
        {/* Previous Day Button */}
        <button
          type="button"
          onClick={onGoToPrevDay}
          title="Previous day (Past / swipe left-to-right)"
          aria-label="Previous day"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-[0.93] transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2]" />
        </button>

        {/* Current Date / Today Pill */}
        <button
          type="button"
          onClick={onGoToToday}
          title={isToday ? "Viewing Today" : "Click to return to Today"}
          className={`min-h-[44px] flex items-center gap-1.5 px-4 rounded-full text-xs font-semibold tracking-tight tabular-nums transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] ${
            isToday
              ? "bg-blue-600 text-white shadow-sm"
              : isUpcoming
              ? "bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300/60 dark:border-amber-800/60 hover:bg-amber-200/80"
              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/80 dark:hover:bg-zinc-700/80"
          }`}
        >
          <Calendar className="w-3.5 h-3.5 opacity-80" />
          <span>{getLabel()}</span>
          {!isToday && (
            <span className="text-[10px] opacity-75 font-normal ml-0.5">
              ({formatNiceDate(selectedDate)})
            </span>
          )}
        </button>

        {/* Next Day Button (slide to upcoming day / future goals) */}
        <button
          type="button"
          onClick={onGoToNextDay}
          title="Upcoming day (Future / swipe right-to-left)"
          aria-label="Upcoming day"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-[0.93] transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
        >
          <ChevronRight className="w-5 h-5 stroke-[2]" />
        </button>
      </nav>
    </footer>
  );
};
