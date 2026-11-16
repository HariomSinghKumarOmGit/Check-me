"use client";

import React, { useState, useEffect } from "react";
import {
  Moon,
  Sun,
  X,
  Sparkles,
  Clock,
  Bell,
  CheckCircle2,
  Calendar,
  ChevronRight,
  Send,
  Sliders,
  Check
} from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord, ActiveSleepSession } from "@/types/tracker";
import { calculateDayHalves, formatDurationHM } from "@/lib/sleepSchedule";
import { playAppleHapticChime, triggerComprehensiveTestPush } from "@/lib/notifications";

interface SleepTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSleep: ActiveSleepSession | null | undefined;
  onStartSleep: () => void;
  onStopSleepAndStartDay: () => void;
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  selectedDate: string;
  syncPasscode?: string;
}

export const SleepTrackerModal: React.FC<SleepTrackerModalProps> = ({
  isOpen,
  onClose,
  activeSleep,
  onStartSleep,
  onStopSleepAndStartDay,
  record,
  onUpdateRecord,
  selectedDate,
  syncPasscode = "TRACKER-2026"
}) => {
  const [elapsedSleepSeconds, setElapsedSleepSeconds] = useState(0);
  const [currentTimeStr, setCurrentTimeStr] = useState("");
  const [showManualAdjust, setShowManualAdjust] = useState(false);
  const [testPushStatus, setTestPushStatus] = useState<string>("");
  const [isTestingPush, setIsTestingPush] = useState(false);

  // Manual time inputs
  const [manualBedtime, setManualBedtime] = useState("23:30");
  const [manualWakeTime, setManualWakeTime] = useState("07:30");

  const isSleeping = Boolean(activeSleep?.isSleeping);

  // Live elapsed sleep timer & clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTimeStr(
        now.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          hour12: true
        })
      );

      if (isSleeping && activeSleep?.startedAt) {
        const start = new Date(activeSleep.startedAt).getTime();
        const diffSecs = Math.max(0, Math.floor((now.getTime() - start) / 1000));
        setElapsedSleepSeconds(diffSecs);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [isSleeping, activeSleep?.startedAt]);

  if (!isOpen) return null;

  // Day halves calculation based on stored record or manual inputs
  const sleepStartForCalc = record.sleepStartTime || (activeSleep?.startedAt ? activeSleep.startedAt : undefined);
  const sleepEndForCalc = record.sleepEndTime;
  const dayHalves = calculateDayHalves(sleepStartForCalc, sleepEndForCalc, selectedDate);

  const handleTapStartSleep = () => {
    playAppleHapticChime();
    confetti({
      particleCount: 40,
      spread: 50,
      origin: { y: 0.6 },
      colors: ["#6366f1", "#818cf8", "#c7d2fe", "#38bdf8"]
    });
    onStartSleep();
  };

  const handleTapStopSleep = () => {
    playAppleHapticChime();
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.5 },
      colors: ["#f59e0b", "#10b981", "#3b82f6", "#6366f1"]
    });
    onStopSleepAndStartDay();
    // Return to main page automatically
    setTimeout(() => {
      onClose();
    }, 450);
  };

  const handleSaveManualTimes = () => {
    playAppleHapticChime();
    const [by, bm, bd] = selectedDate.split("-").map(Number);
    const [bH, bM] = manualBedtime.split(":").map(Number);
    const [wH, wM] = manualWakeTime.split(":").map(Number);

    const bedDate = new Date(by, bm - 1, bd - 1, bH, bM, 0);
    const wakeDate = new Date(by, bm - 1, bd, wH, wM, 0);

    const diffMins = Math.round((wakeDate.getTime() - bedDate.getTime()) / (60 * 1000));
    const calc = calculateDayHalves(bedDate.toISOString(), wakeDate.toISOString(), selectedDate);

    onUpdateRecord({
      sleepStartTime: bedDate.toISOString(),
      sleepEndTime: wakeDate.toISOString(),
      sleepDurationMinutes: diffMins,
      halfTime: calc.halfTimeStr
    });

    setShowManualAdjust(false);
  };

  const handleRunPushTest = async () => {
    setIsTestingPush(true);
    setTestPushStatus("Testing notification...");
    try {
      const res = await triggerComprehensiveTestPush(syncPasscode);
      setTestPushStatus(res.message);
    } catch (err) {
      setTestPushStatus("Error: " + String(err));
    } finally {
      setIsTestingPush(false);
    }
  };

  const formatElapsedHM = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}h ${m < 10 ? `0${m}` : m}m ${s < 10 ? `0${s}` : s}s`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-lg bg-[#0e0f17] text-white rounded-3xl border border-indigo-500/20 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <Moon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
                <span>Night Schedule &amp; Day Halves</span>
              </h2>
              <p className="text-[10px] text-zinc-400 font-mono">
                {currentTimeStr || "Sleep Tracking"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* STATE A: Currently Sleeping */}
          {isSleeping ? (
            <div className="space-y-4 text-center py-2">
              <div className="relative inline-block mx-auto">
                <div className="absolute inset-0 rounded-full bg-indigo-500/30 blur-2xl animate-pulse" />
                <button
                  type="button"
                  onClick={handleTapStopSleep}
                  className="relative group w-44 h-44 mx-auto rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-500 text-zinc-950 p-1 shadow-[0_0_50px_rgba(245,158,11,0.35)] hover:scale-105 active:scale-95 transition-all flex flex-col items-center justify-center"
                >
                  <Sun className="w-10 h-10 stroke-[2.2] text-zinc-950 animate-spin-slow mb-1" />
                  <span className="text-base font-black tracking-tight uppercase">
                    Woke Up
                  </span>
                  <span className="text-[11px] font-bold text-zinc-800">
                    Start Your Day
                  </span>
                </button>
              </div>

              <div className="space-y-1">
                <h3 className="text-lg font-black tracking-tight text-white">
                  Good morning! Are you awake?
                </h3>
                <p className="text-xs text-indigo-200/80 max-w-sm mx-auto">
                  Tap above to stop sleep, calculate your 2 day halves, and return to your main study dashboard.
                </p>
              </div>

              {/* Live sleep elapsed pill */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/5 border border-white/10 font-mono text-sm">
                <Clock className="w-4 h-4 text-indigo-400" />
                <span className="text-indigo-300 font-bold">
                  {formatElapsedHM(elapsedSleepSeconds)}
                </span>
                <span className="text-[10px] text-zinc-400">asleep</span>
              </div>
            </div>
          ) : (
            /* STATE B: Awake / Preparing to Sleep */
            <div className="space-y-5 text-center py-1">
              <div className="relative inline-block mx-auto">
                <div className="absolute inset-0 rounded-full bg-indigo-600/30 blur-3xl animate-pulse" />
                <button
                  type="button"
                  onClick={handleTapStartSleep}
                  className="relative group w-44 h-44 mx-auto rounded-full bg-gradient-to-tr from-indigo-700 via-indigo-600 to-purple-600 text-white p-1 shadow-[0_0_50px_rgba(99,102,241,0.4)] hover:scale-105 active:scale-95 transition-all flex flex-col items-center justify-center border-2 border-indigo-400/40"
                >
                  <Moon className="w-10 h-10 stroke-[2] text-indigo-200 mb-1 group-hover:rotate-12 transition-transform" />
                  <span className="text-sm font-black tracking-tight uppercase text-white">
                    Start Sleep
                  </span>
                  <span className="text-[10px] font-semibold text-indigo-200">
                    Tap to begin night
                  </span>
                </button>
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-black tracking-tight text-white">
                  Are you going to sleep?
                </h3>
                <p className="text-xs text-zinc-300/80 max-w-sm mx-auto leading-relaxed">
                  Tap the moon to start tracking your night schedule. When you wake up, one tap calculates your midday half time and schedules your notifications!
                </p>
              </div>

              {/* Prompt before sleep: Second Half Log */}
              {!(record.secondHalfLog || record.sittingNotes) && (
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <span>🌙 Second Half Log (Before Sleep)</span>
                    </span>
                    <span className="text-[10px] text-zinc-400">Optional now</span>
                  </div>
                  <textarea
                    rows={2}
                    value={record.secondHalfLog || record.sittingNotes || ""}
                    onChange={(e) => onUpdateRecord({
                      secondHalfLog: e.target.value,
                      sittingNotes: e.target.value
                    })}
                    placeholder="Log what you learned or finished before sleeping..."
                    className="w-full text-xs rounded-xl bg-black/40 border border-white/10 p-2.5 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-400 resize-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Day Halves Schedule Breakdown Card */}
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Your Day Halves Calculation</span>
              </h4>
              <span className="text-[10px] font-mono text-zinc-400">
                24h Waking Ratio
              </span>
            </div>

            {/* Timeline Breakdown */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {/* 1st Half Box */}
              <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-800/40 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-indigo-300">
                  <span>First Half</span>
                  <span className="text-[10px] text-indigo-400">Morning</span>
                </div>
                <p className="text-sm font-mono font-bold text-white">
                  {dayHalves.firstHalfWindow}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-zinc-400 pt-0.5">
                  <Bell className="w-3 h-3 text-amber-400" />
                  <span>Push Alert at {dayHalves.halfTimeStr}</span>
                </div>
              </div>

              {/* 2nd Half Box */}
              <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-800/40 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-purple-300">
                  <span>Second Half</span>
                  <span className="text-[10px] text-purple-400">Afternoon/Night</span>
                </div>
                <p className="text-sm font-mono font-bold text-white">
                  {dayHalves.secondHalfWindow}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-zinc-400 pt-0.5">
                  <Moon className="w-3 h-3 text-indigo-400" />
                  <span>Log before sleep</span>
                </div>
              </div>
            </div>

            {/* Details Footer */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-zinc-400">
              <span>Sleep: {dayHalves.sleepDurationFormatted}</span>
              <span>Waking: {dayHalves.awakeDurationFormatted} (2 × {formatDurationHM(dayHalves.halfAwakeMinutes)})</span>
            </div>
          </div>

          {/* Manual adjustment section */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowManualAdjust(!showManualAdjust)}
              className="w-full text-xs text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 py-1.5"
            >
              <Sliders className="w-3 h-3" />
              <span>{showManualAdjust ? "Hide Manual Adjustments" : "Adjust Bedtime / Wake Time Manually"}</span>
            </button>

            {showManualAdjust && (
              <div className="mt-2 p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-zinc-400 block mb-1">
                      Bedtime (Sleep Start)
                    </label>
                    <input
                      type="time"
                      value={manualBedtime}
                      onChange={(e) => setManualBedtime(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5 text-white font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400 block mb-1">
                      Wake Time (Start Day)
                    </label>
                    <input
                      type="time"
                      value={manualWakeTime}
                      onChange={(e) => setManualWakeTime(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5 text-white font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveManualTimes}
                  className="w-full py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors"
                >
                  Apply &amp; Recalculate Day Halves
                </button>
              </div>
            )}
          </div>

          {/* Test Push Notification button */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
            <span className="text-[11px] text-zinc-400">
              Notification Status:
            </span>
            <button
              type="button"
              onClick={handleRunPushTest}
              disabled={isTestingPush}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Send className="w-3 h-3 text-indigo-400" />
              <span>{isTestingPush ? "Testing..." : "Test Push Notification"}</span>
            </button>
          </div>

          {testPushStatus && (
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-zinc-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
              <span>{testPushStatus}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-white/10 bg-white/[0.02] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};
