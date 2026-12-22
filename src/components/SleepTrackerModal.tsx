"use client";

import React, { useState, useEffect } from "react";
import {
  Moon,
  Sun,
  X,
  Clock,
  Bell,
  CheckCircle2,
  Calendar,
  Send,
  Sliders,
  Check,
  Trash2,
  AlertCircle,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord, ActiveSleepSession } from "@/types/tracker";
import {
  calculateDayHalves,
  formatDurationHM,
  getNightTrackingCount,
  getTrackedNightsList,
  getWake4HourStatus
} from "@/lib/sleepSchedule";
import {
  playAppleHapticChime,
  triggerComprehensiveTestPush,
  getPushSupportInfo
} from "@/lib/notifications";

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
  dailyRecords?: Record<string, DailyTrackingRecord>;
  onDeleteSleepRecord?: (dateStr: string) => void;
  onCancelActiveSleep?: () => void;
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
  syncPasscode = "TRACKER-2026",
  dailyRecords = {},
  onDeleteSleepRecord,
  onCancelActiveSleep
}) => {
  const [elapsedSleepSeconds, setElapsedSleepSeconds] = useState(0);
  const [currentTimeStr, setCurrentTimeStr] = useState("");
  const [showManualAdjust, setShowManualAdjust] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [testPushStatus, setTestPushStatus] = useState<string>("");
  const [isTestingPush, setIsTestingPush] = useState(false);
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);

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

  // Day halves calculation based on stored record or active session
  const sleepStartForCalc = record.sleepStartTime || (activeSleep?.startedAt ? activeSleep.startedAt : undefined);
  const sleepEndForCalc = record.sleepEndTime;
  const dayHalves = calculateDayHalves(sleepStartForCalc, sleepEndForCalc, selectedDate);

  // Night system count & history
  const nightCount = getNightTrackingCount(dailyRecords);
  const trackedNights = getTrackedNightsList(dailyRecords);
  const hasRecordedSleepToday = Boolean(
    (record.sleepDurationMinutes && record.sleepDurationMinutes > 0) || record.sleepEndTime
  );
  const wake4HourStatus = getWake4HourStatus(record);
  const pushSupport = getPushSupportInfo();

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
    setTimeout(() => {
      onClose();
    }, 450);
  };

  // Quick one-tap: user forgot to tap Start Sleep; log wake time now assuming 8h sleep
  const handleTapLogAwakeNow = () => {
    playAppleHapticChime();
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.55 },
      colors: ["#f59e0b", "#10b981", "#38bdf8"]
    });
    const wakeDate = new Date();
    const sleepMins = 8 * 60; // Default 8 hours sleep -> 16h awake -> 8h half-time
    const bedDate = new Date(wakeDate.getTime() - sleepMins * 60 * 1000);
    const calc = calculateDayHalves(bedDate.toISOString(), wakeDate.toISOString(), selectedDate);

    onUpdateRecord({
      sleepStartTime: bedDate.toISOString(),
      sleepEndTime: wakeDate.toISOString(),
      sleepDurationMinutes: sleepMins,
      halfTime: calc.halfTimeStr,
      wakeRemindersSent: [],
      lastWakeReminderSentAt: undefined,
      wakeRemindersSentCount: 0
    });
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

  const handleDeleteCurrentResult = () => {
    playAppleHapticChime();
    if (onDeleteSleepRecord) {
      onDeleteSleepRecord(selectedDate);
    } else {
      onUpdateRecord({
        sleepStartTime: undefined,
        sleepEndTime: undefined,
        sleepDurationMinutes: undefined,
        halfTime: undefined,
        firstHalfNotified: undefined,
        secondHalfNotified: undefined,
        wakeRemindersSent: [],
        lastWakeReminderSentAt: undefined,
        wakeRemindersSentCount: 0
      });
    }
    setConfirmDeleteDate(null);
  };

  const handleDeleteSpecificNight = (targetDate: string) => {
    playAppleHapticChime();
    if (onDeleteSleepRecord) {
      onDeleteSleepRecord(targetDate);
    }
    setConfirmDeleteDate(null);
  };

  const handleRunPushTest = async () => {
    setIsTestingPush(true);
    setTestPushStatus("Connecting to push service...");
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
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <Moon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight text-white">
                  Sleep &amp; Awake Calculator
                </h2>
                {/* Night System Count Badge */}
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold border border-indigo-500/30">
                  {nightCount} {nightCount === 1 ? "Night" : "Nights"} Tracked
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 font-mono">
                {currentTimeStr || "Sleep Tracking"} • Date: {selectedDate}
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
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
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
                  Tap above to end sleep, calculate your midday half time, and start the 4-hour phone alert cycle!
                </p>
              </div>

              {/* Live sleep elapsed pill & Cancel active sleep */}
              <div className="flex items-center justify-center gap-2">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/5 border border-white/10 font-mono text-sm">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <span className="text-indigo-300 font-bold">
                    {formatElapsedHM(elapsedSleepSeconds)}
                  </span>
                  <span className="text-[10px] text-zinc-400">asleep</span>
                </div>

                {onCancelActiveSleep && (
                  <button
                    type="button"
                    onClick={() => {
                      playAppleHapticChime();
                      onCancelActiveSleep();
                    }}
                    title="Cancel accidental sleep session"
                    className="px-3 py-2 rounded-2xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-medium border border-red-500/20 transition-colors flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Cancel Session</span>
                  </button>
                )}
              </div>
            </div>
          ) : hasRecordedSleepToday ? (
            /* STATE B: Sleep Result Logged for this Date */
            <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      Recorded Night Result ({selectedDate})
                    </h3>
                    <p className="text-[10px] text-zinc-400">
                      Bedtime: {dayHalves.bedtimeStr} ➔ Woke up: {dayHalves.wakeTimeStr}
                    </p>
                  </div>
                </div>

                {/* Sleep duration highlight */}
                <div className="text-right">
                  <span className="text-base font-black text-indigo-300">
                    {dayHalves.sleepDurationFormatted}
                  </span>
                  <span className="block text-[9px] text-zinc-400 uppercase">
                    Duration
                  </span>
                </div>
              </div>

              {/* Metrics Grid: 1st Half & 2nd Half of Day */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/5 space-y-0.5">
                  <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                    1st Half of Day
                  </span>
                  <p className="font-bold text-amber-300 font-mono">
                    {dayHalves.firstHalfWindow}
                  </p>
                  <p className="text-[10px] text-zinc-500">
                    {formatDurationHM(dayHalves.halfAwakeMinutes)} span
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/5 space-y-0.5">
                  <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                    2nd Half of Day
                  </span>
                  <p className="font-bold text-emerald-300 font-mono">
                    {dayHalves.secondHalfWindow}
                  </p>
                  <p className="text-[10px] text-zinc-500">
                    {formatDurationHM(dayHalves.awakeDurationMinutes - dayHalves.halfAwakeMinutes)} span
                  </p>
                </div>
              </div>

              {/* 4-Hour Wake Alerts Progress Pills */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-zinc-400 font-medium flex items-center gap-1.5">
                  <Bell className="w-3 h-3 text-indigo-400" />
                  <span>4-Hour Post-Wake Notification Schedule:</span>
                </span>
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {wake4HourStatus.milestones.map((m) => (
                    <div
                      key={m.hourOffset}
                      className={`p-1.5 rounded-xl border text-[10px] font-mono transition-colors ${
                        m.isSent
                          ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                          : m.isPast
                          ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300"
                          : "bg-white/[0.03] border-white/10 text-zinc-400"
                      }`}
                    >
                      <span className="block font-bold">+{m.hourOffset}h</span>
                      <span className="block text-[9px] truncate">{m.timeStr}</span>
                      {m.isSent && <span className="block text-[8px] text-emerald-400">✓ Sent</span>}
                    </div>
                  ))}
                </div>
              </div>

              {/* DELETE THIS NIGHT RESULT BUTTON */}
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                {confirmDeleteDate === selectedDate ? (
                  <div className="w-full flex items-center justify-between gap-2 p-2 rounded-xl bg-red-950/40 border border-red-500/30">
                    <span className="text-xs text-red-300 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                      Delete this night result?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDate(null)}
                        className="px-2.5 py-1 text-xs text-zinc-400 hover:text-white transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteCurrentResult}
                        className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition-colors"
                      >
                        Yes, Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="text-[11px] text-zinc-400">
                      Need to clear or re-record?
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDate(selectedDate)}
                      className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 text-xs font-semibold border border-red-500/20 transition-colors flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Sleep Result</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* STATE C: Awake / Ready to Start Sleep */
            <div className="space-y-4 text-center py-1">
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
                  Tap above when going to bed. When you wake up, one tap calculates your 2 day halves and automatically sends notifications directly to your phone every 4 hours!
                </p>
              </div>

              {/* Quick Awake-Only Log (assumes 8h sleep -> calculates 16h awake & half time) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleTapLogAwakeNow}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500/20 to-emerald-500/20 hover:from-amber-500/30 hover:to-emerald-500/30 border border-amber-400/40 text-amber-200 hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span>I Am Awake (Assume 8h Sleep &amp; Calc Half Time)</span>
                </button>
                <p className="text-[10px] text-zinc-500 mt-1.5">
                  Forgot to tap Start Sleep? Logs wake time as right now with 8h sleep (16h awake / 8h halves).
                </p>
              </div>

              {/* Optional Second Half Note before sleep */}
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
                    placeholder="Log what you accomplished before sleeping..."
                    className="w-full text-xs rounded-xl bg-black/40 border border-white/10 p-2.5 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-400 resize-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* ALL TRACKED NIGHTS HISTORY SECTION (VIEW & DELETE ANY RESULT) */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="w-full p-3.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold text-white">
                  Tracked Nights History ({nightCount})
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                <span>{showHistory ? "Hide" : "View & Delete Results"}</span>
                {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </button>

            {showHistory && (
              <div className="p-3 border-t border-white/10 space-y-2 max-h-52 overflow-y-auto">
                {trackedNights.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-3 text-center">
                    No night sessions recorded yet. Tap Start Sleep when you go to bed.
                  </p>
                ) : (
                  trackedNights.map((night) => (
                    <div
                      key={night.date}
                      className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-zinc-200">
                            {night.date}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-mono text-[10px]">
                            {night.sleepDurationFormatted}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-400">
                          {night.bedtimeStr} ➔ {night.wakeTimeStr} • Midday {night.halfTimeStr}
                        </p>
                      </div>

                      {confirmDeleteDate === night.date ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDate(null)}
                            className="px-2 py-0.5 text-[10px] text-zinc-400 hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSpecificNight(night.date)}
                            className="px-2 py-0.5 bg-red-600 hover:bg-red-700 text-white font-bold text-[10px] rounded-md"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDate(night.date)}
                          title="Delete this night result"
                          className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* 4-HOUR PHONE NOTIFICATION STATUS & SETUP */}
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-amber-400" />
                <span>4-Hour Post-Wake Phone Reminders</span>
              </h4>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold ${
                pushSupport.permission === "granted"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
              }`}>
                {pushSupport.permission === "granted" ? "Active" : "Action Needed"}
              </span>
            </div>

            <p className="text-xs text-zinc-300/80 leading-relaxed">
              Every 4 hours after you wake up, a notification is sent directly to your phone listing what is still pending (ML, Rust, Sitting hours left, College study).
            </p>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
              <span className="text-[11px] text-zinc-400">
                Direct phone push test:
              </span>
              <button
                type="button"
                onClick={handleRunPushTest}
                disabled={isTestingPush}
                className="px-3 py-1.5 rounded-xl bg-indigo-600/80 hover:bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Send className="w-3 h-3" />
                <span>{isTestingPush ? "Testing..." : "Send Test Alert to Phone"}</span>
              </button>
            </div>

            {testPushStatus && (
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-zinc-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                <span>{testPushStatus}</span>
              </div>
            )}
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
                  Save Sleep Schedule
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-white/10 bg-white/[0.02] flex items-center justify-between">
          <span className="text-[11px] text-zinc-400 px-2 font-mono">
            {nightCount} {nightCount === 1 ? "night" : "nights"} in night system
          </span>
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
