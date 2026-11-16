"use client";

import React from "react";
import { Menu, Calendar, Moon } from "lucide-react";

interface HeaderProps {
  onOpenSidebar: () => void;
  onOpenDatesheet?: () => void;
  onOpenSleepTracker?: () => void;
  isSleeping?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSidebar,
  onOpenDatesheet,
  onOpenSleepTracker,
  isSleeping = false
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#09090b]/90 backdrop-blur-md border-b border-zinc-100 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Horizontal bars on left top */}
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation drawer"
          className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition-all"
        >
          <Menu className="w-5 h-5 stroke-[2]" />
        </button>

        <div className="flex items-center gap-2">
          {/* Active Sleep Pill Shortcut */}
          {isSleeping && onOpenSleepTracker && (
            <button
              type="button"
              onClick={onOpenSleepTracker}
              title="Currently Sleeping - Tap to Wake Up"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-sm animate-pulse active:scale-95 transition-all"
            >
              <Moon className="w-3.5 h-3.5 fill-white" />
              <span>Sleeping...</span>
            </button>
          )}

          {/* Quick Datesheet & Calendar Button */}
          {onOpenDatesheet && (
            <button
              type="button"
              onClick={onOpenDatesheet}
              title="Open Exam Datesheet & Calendar"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-900/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100/80 dark:hover:bg-blue-900/60 text-xs font-semibold transition-all active:scale-95 shadow-sm"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Datesheet</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
