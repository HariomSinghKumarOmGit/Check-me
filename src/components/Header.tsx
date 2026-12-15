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
    <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-white/90 dark:bg-[#09090b]/90 backdrop-blur-md border-b border-zinc-100 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Horizontal bars on left top */}
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation drawer"
          className="min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-[0.97] transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
        >
          <Menu className="w-5 h-5 stroke-[2]" />
        </button>

        <div className="flex items-center gap-2">
          {/* Active Sleep Pill or Crescent Moon Shortcut */}
          {isSleeping && onOpenSleepTracker ? (
            <button
              type="button"
              onClick={onOpenSleepTracker}
              title="Currently Sleeping - Tap to Wake Up"
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-sm animate-pulse active:scale-[0.97] transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
            >
              <Moon className="w-3.5 h-3.5 fill-white" />
              <span>Sleeping...</span>
            </button>
          ) : onOpenSleepTracker ? (
            <button
              type="button"
              onClick={onOpenSleepTracker}
              title="Night Schedule & Sleep Tracker (4-Hour Alerts)"
              aria-label="Night Schedule & Sleep Tracker"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/50 dark:border-indigo-900/40 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] shadow-sm"
            >
              <Moon className="w-4 h-4 stroke-[2]" />
            </button>
          ) : null}

          {/* Quick Datesheet & Calendar Button */}
          {onOpenDatesheet && (
            <button
              type="button"
              onClick={onOpenDatesheet}
              title="Open Exam Datesheet & Calendar"
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-900/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100/80 dark:hover:bg-blue-900/60 text-xs font-semibold transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] shadow-sm"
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
