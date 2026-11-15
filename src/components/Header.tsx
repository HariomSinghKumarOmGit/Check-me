"use client";

import React, { useState, useEffect } from "react";
import { Cloud, Bell, Sun, Moon, Volume2, VolumeX, Calendar, Smartphone, RefreshCw } from "lucide-react";
import { StudyState } from "@/types/tracker";
import { getTodayDateString } from "@/lib/storage";

interface HeaderProps {
  state: StudyState;
  selectedDate: string;
  onDateChange: (date: string) => void;
  onOpenSync: () => void;
  onOpenReminder: () => void;
  onToggleSound: () => void;
  isSyncing: boolean;
  onTriggerSync: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  state,
  selectedDate,
  onDateChange,
  onOpenSync,
  onOpenReminder,
  onToggleSound,
  isSyncing,
  onTriggerSync
}) => {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const today = getTodayDateString();
  const isToday = selectedDate === today;

  useEffect(() => {
    // Check saved theme or system preference
    const saved = localStorage.getItem("study_theme") as "dark" | "light" | null;
    if (saved) {
      setTheme(saved);
      document.documentElement.classList.toggle("dark", saved === "dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("study_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  return (
    <header className="border-b clean-border bg-[var(--bg-card)]/90 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-6 py-3 transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Title & Scientific Branding */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 flex items-center justify-center font-mono font-bold text-sm shadow-sm">
            20
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base tracking-tight text-zinc-900 dark:text-zinc-100">
                DAILY STUDY COMMAND
              </h1>
              <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border clean-border">
                DUAL SPRINT
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 font-sans">
              Scientific Progress Matrix &bull; ML + Rust Systems &bull; 4h Interval Ticker
            </p>
          </div>
        </div>

        {/* Controls: Date, Sync, 4h Reminder, Theme & Sound */}
        <div className="flex items-center flex-wrap gap-2 text-xs">
          {/* Quick Date Selector */}
          <div className="flex items-center clean-card rounded-lg px-2 py-1 text-xs">
            <Calendar className="w-3.5 h-3.5 text-zinc-400 mr-1.5" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="bg-transparent text-zinc-800 dark:text-zinc-200 text-xs focus:outline-none cursor-pointer font-mono"
            />
            {!isToday && (
              <button
                onClick={() => onDateChange(today)}
                className="ml-1.5 px-1.5 py-0.5 bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded text-[10px] font-mono font-semibold transition"
              >
                Today
              </button>
            )}
          </div>

          {/* Sync Code Pill */}
          <button
            onClick={onOpenSync}
            className="flex items-center gap-1.5 px-2.5 py-1 clean-card rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition font-mono"
            title="Cross-device cloud sync and mobile QR code"
          >
            <Cloud className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin text-zinc-400" : "text-zinc-500"}`} />
            <span>Sync: <strong className="text-zinc-900 dark:text-zinc-100">{state.syncCode}</strong></span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          </button>

          {/* 4h Reminder Ticker Button */}
          <button
            onClick={onOpenReminder}
            className="flex items-center gap-1.5 px-2.5 py-1 clean-card rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition font-mono"
            title="4-Hour Study Reminder settings"
          >
            <Bell className="w-3.5 h-3.5 text-zinc-500" />
            <span>4h Alert</span>
          </button>

          {/* Light / Dark Mode Toggle */}
          <button
            onClick={toggleTheme}
            className="p-1.5 clean-card rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            className="p-1.5 clean-card rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
            title={state.soundEnabled ? "Mute audio alerts" : "Unmute audio alerts"}
          >
            {state.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-zinc-800 dark:text-zinc-200" />
            ) : (
              <VolumeX className="w-4 h-4 text-zinc-400" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
