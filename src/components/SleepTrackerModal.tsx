"use client";

import React, { useState, useEffect, useMemo } from "react";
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
  Trash2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  RotateCcw
} from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord, ActiveSleepSession } from "@/types/tracker";
import {
  calculateDayHalves,
  formatDurationHM,
  formatTimeAMPM,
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
  onLogAwakeNow?: () => void;
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  selectedDate: string;
  syncPasscode?: string;
  dailyRecords?: Record<string, DailyTrackingRecord>;
  onDeleteSleepRecord?: (dateStr: string) => void;
  onCancelActiveSleep?: () => void;
}

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;

export const SleepTrackerModal: React.FC<SleepTrackerModalProps> = ({
  isOpen,
  onClose,
  activeSleep,
  onStartSleep,
  onStopSleepAndStartDay,
  onLogAwakeNow,
  record,
  onUpdateRecord,
  selectedDate,
  syncPasscode = "TRACKER-2026",
  dailyRecords = {},
  onDeleteSleepRecord,
  onCancelActiveSleep
}) => {
  const [elapsedSleepSeconds, setElapsedSleepSeconds] = useState(0);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [showManualAdjust, setShowManualAdjust] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPushPanel, setShowPushPanel] = useState(false);
  const [testPushStatus, setTestPushStatus] = useState<string>("");
  const [isTestingPush, setIsTestingPush] = useState(false);
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);

  // Manual time inputs
  const [manualBedtime, setManualBedtime] = useState("23:30");
  const [manualWakeTime, setManualWakeTime] = useState("07:30");

  const isSleeping = Boolean(activeSleep?.isSleeping);

  // Live elapsed sleep timer & clock
  useEffect(() => {
    if (!isOpen) return;
    const updateTime = () => {
      const now = new Date();
      setNowDate(now);
      if (isSleeping && activeSleep?.startedAt) {
        const start = new Date(activeSleep.startedAt).getTime();
        const diffSecs = Math.max(0, Math.floor((now.getTime() - start) / 1000));
        setElapsedSleepSeconds(diffSecs);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [isOpen, isSleeping, activeSleep?.startedAt]);

  const currentTimeStr = useMemo(
    () =>
      nowDate.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      }),
    [nowDate]
  );

  // Projected 8h cycle times from RIGHT NOW (for Sleep Log & Wake Log previews)
  const projectedSleepCycle = useMemo(() => {
    const start = nowDate;
    const expectedWake = new Date(start.getTime() + EIGHT_HOURS_MS);
    const halfTime = new Date(expectedWake.getTime() + EIGHT_HOURS_MS);
    const nextBed = new Date(halfTime.getTime() + EIGHT_HOURS_MS);
    return {
      sleepStr: formatTimeAMPM(start),
      wakeStr: formatTimeAMPM(expectedWake),
      halfStr: formatTimeAMPM(halfTime),
      nextBedStr: formatTimeAMPM(nextBed)
    };
  }, [nowDate]);

  const projectedWakeCycle = useMemo(() => {
    const wake = nowDate;
    const assumedBed = new Date(wake.getTime() - EIGHT_HOURS_MS);
    const halfTime = new Date(wake.getTime() + EIGHT_HOURS_MS);
    return {
      bedStr: formatTimeAMPM(assumedBed),
      wakeStr: formatTimeAMPM(wake),
      halfStr: formatTimeAMPM(halfTime)
    };
  }, [nowDate]);

  // Active sleep 8h plan timeline
  const activeSleepPlan = useMemo(() => {
    if (!isSleeping || !activeSleep?.startedAt) return null;
    const start = new Date(activeSleep.startedAt);
    const expectedWake = new Date(start.getTime() + EIGHT_HOURS_MS);
    const halfTime = new Date(expectedWake.getTime() + EIGHT_HOURS_MS);
    const nextBed = new Date(halfTime.getTime() + EIGHT_HOURS_MS);
    const progressPct = Math.min(100, Math.round((elapsedSleepSeconds / (8 * 3600)) * 100));
    const remainingSecs = Math.max(0, 8 * 3600 - elapsedSleepSeconds);
    return {
      startStr: formatTimeAMPM(start),
      expectedWakeStr: formatTimeAMPM(expectedWake),
      halfTimeStr: formatTimeAMPM(halfTime),
      nextBedStr: formatTimeAMPM(nextBed),
      progressPct,
      remainingSecs
    };
  }, [isSleeping, activeSleep?.startedAt, elapsedSleepSeconds]);

  if (!isOpen) return null;

  const sleepStartForCalc = record.sleepStartTime || activeSleep?.startedAt;
  const sleepEndForCalc = record.sleepEndTime;
  const dayHalves = calculateDayHalves(sleepStartForCalc, sleepEndForCalc, selectedDate);

  const nightCount = getNightTrackingCount(dailyRecords);
  const trackedNights = getTrackedNightsList(dailyRecords);
  const hasRecordedSleepToday = Boolean(
    (record.sleepDurationMinutes && record.sleepDurationMinutes > 0) || record.sleepEndTime
  );
  const wake4HourStatus = getWake4HourStatus(record, nowDate);
  const pushSupport = getPushSupportInfo();

  const handleTapStartSleep = () => {
    playAppleHapticChime();
    confetti({
      particleCount: 35,
      spread: 50,
      origin: { y: 0.6 },
      colors: ["#6366f1", "#818cf8", "#c7d2fe", "#38bdf8"]
    });
    onStartSleep();
  };

  const handleTapStopSleep = () => {
    playAppleHapticChime();
    confetti({
      particleCount: 55,
      spread: 70,
      origin: { y: 0.5 },
      colors: ["#f59e0b", "#10b981", "#3b82f6", "#6366f1"]
    });
    onStopSleepAndStartDay();
  };

  // Quick one-tap Wake Log: assumes 8h sleep -> 16h awake -> 8h halves
  const handleTapLogAwakeNow = () => {
    playAppleHapticChime();
    confetti({
      particleCount: 45,
      spread: 60,
      origin: { y: 0.55 },
      colors: ["#f59e0b", "#10b981", "#38bdf8"]
    });

    if (onLogAwakeNow) {
      onLogAwakeNow();
      return;
    }

    const wakeDate = new Date();
    const sleepMins = 8 * 60;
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
    if (wakeDate.getTime() <= bedDate.getTime()) {
      wakeDate.setDate(wakeDate.getDate() + 1);
    }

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
    setTestPushStatus("Sending test alert...");
    try {
      const res = await triggerComprehensiveTestPush(syncPasscode);
      setTestPushStatus(res.message);
    } catch (err) {
      setTestPushStatus("Error: " + String(err));
    } finally {
      setIsTestingPush(false);
    }
  };

  const formatElapsedHMS = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  };

  const formatShortHM = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Sleep and Awake Calculator"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-[#0d0e15] text-zinc-100 rounded-t-3xl sm:rounded-3xl border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[88vh] pb-[env(safe-area-inset-bottom)]">
        {/* Top grabber handle on mobile */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isSleeping
                ? "bg-indigo-500/25 text-indigo-300 border border-indigo-400/30"
                : "bg-white/[0.06] text-indigo-300 border border-white/10"
            }`}>
              {isSleeping ? (
                <Moon className="w-5 h-5 stroke-[2]" />
              ) : (
                <Clock className="w-5 h-5 stroke-[2]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[15px] font-bold tracking-tight text-white">
                  Sleep &amp; Awake Calculator
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 font-semibold border border-indigo-400/25 tabular-nums">
                  {nightCount} {nightCount === 1 ? "night" : "nights"}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">
                {currentTimeStr} • {selectedDate}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sleep Calculator"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* STATE A: Currently Sleeping (8h target + live timer + timeline) */}
          {isSleeping && activeSleepPlan ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-b from-indigo-950/70 to-indigo-950/30 border border-indigo-400/25 p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                      <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                      Sleeping Now
                    </span>
                    <p className="text-2xl sm:text-3xl font-mono font-bold tracking-tight text-white tabular-nums mt-1">
                      {formatElapsedHMS(elapsedSleepSeconds)}
                    </p>
                    <p className="text-xs text-zinc-300 mt-0.5 tabular-nums">
                      Started at <span className="font-mono font-semibold text-white">{activeSleepPlan.startStr}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">
                      Target Wake
                    </span>
                    <span className="text-lg font-mono font-bold text-amber-300 tabular-nums">
                      {activeSleepPlan.expectedWakeStr}
                    </span>
                    <span className="text-[10px] text-zinc-400 block tabular-nums">
                      {activeSleepPlan.remainingSecs > 0
                        ? `${formatShortHM(activeSleepPlan.remainingSecs)} left`
                        : "8h goal reached"}
                    </span>
                  </div>
                </div>

                {/* Progress bar toward 8h sleep */}
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-400 to-amber-400 transition-all duration-500"
                      style={{ width: `${Math.max(3, activeSleepPlan.progressPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono tabular-nums">
                    <span>0h</span>
                    <span>{activeSleepPlan.progressPct}% of 8h</span>
                    <span>8h</span>
                  </div>
                </div>

                {/* Projected 8h Cycle Timeline */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-2.5 text-center">
                    <span className="text-[10px] text-indigo-300 uppercase font-semibold block">Sleep</span>
                    <span className="text-xs font-mono font-bold text-white tabular-nums mt-0.5 block">
                      {activeSleepPlan.startStr}
                    </span>
                  </div>
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-2.5 text-center">
                    <span className="text-[10px] text-amber-300 uppercase font-semibold block">Wake (+8h)</span>
                    <span className="text-xs font-mono font-bold text-amber-200 tabular-nums mt-0.5 block">
                      {activeSleepPlan.expectedWakeStr}
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-2.5 text-center">
                    <span className="text-[10px] text-emerald-300 uppercase font-semibold block">Half (+16h)</span>
                    <span className="text-xs font-mono font-bold text-emerald-200 tabular-nums mt-0.5 block">
                      {activeSleepPlan.halfTimeStr}
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary Action Row */}
              <div className="grid grid-cols-3 gap-2.5">
                {onCancelActiveSleep && (
                  <button
                    type="button"
                    onClick={() => {
                      playAppleHapticChime();
                      onCancelActiveSleep();
                    }}
                    className="col-span-1 min-h-[48px] px-3 rounded-2xl bg-white/[0.05] hover:bg-red-500/15 border border-white/10 hover:border-red-400/30 text-zinc-300 hover:text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Cancel</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTapStopSleep}
                  className={`${onCancelActiveSleep ? "col-span-2" : "col-span-3"} min-h-[48px] px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(245,158,11,0.25)] transition-colors active:scale-[0.98]`}
                >
                  <Sun className="w-4 h-4 stroke-[2.4]" />
                  <span>Wake Log (I&apos;m Awake Now)</span>
                </button>
              </div>
            </div>
          ) : (
            /* STATE B / C: Awake — Dual Sleep Log & Wake Log Action Cards */
            <div className="space-y-4">
              {/* Dual Primary Action Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleTapStartSleep}
                  className="group text-left p-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white border border-indigo-400/30 shadow-[0_10px_28px_rgba(99,102,241,0.25)] transition-all active:scale-[0.98] flex flex-col justify-between gap-3 min-h-[124px]"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                      <Moon className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 text-indigo-100">
                      +8h
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold tracking-tight">Sleep Log</p>
                    <p className="text-[11px] text-indigo-100/90 mt-0.5 leading-snug tabular-nums">
                      Start now → Wake {projectedSleepCycle.wakeStr}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleTapLogAwakeNow}
                  className="group text-left p-4 rounded-2xl bg-gradient-to-br from-amber-500/20 via-amber-500/15 to-orange-500/15 hover:from-amber-500/30 hover:to-orange-500/25 text-amber-100 border border-amber-400/35 shadow-[0_10px_28px_rgba(245,158,11,0.12)] transition-all active:scale-[0.98] flex flex-col justify-between gap-3 min-h-[124px]"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
                      <Sun className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200">
                      8h Calc
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold tracking-tight text-white">Wake Log</p>
                    <p className="text-[11px] text-amber-100/90 mt-0.5 leading-snug tabular-nums">
                      Awake now → Half {projectedWakeCycle.halfStr}
                    </p>
                  </div>
                </button>
              </div>

              {/* Logged Result Card OR Live 8h Cycle Preview */}
              {hasRecordedSleepToday ? (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-indigo-400/25 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                          Logged for {selectedDate}
                        </h3>
                        <p className="text-[11px] text-zinc-400 font-mono tabular-nums flex items-center gap-1 mt-0.5">
                          <span>{dayHalves.bedtimeStr}</span>
                          <ArrowRight className="w-3 h-3 text-zinc-500" />
                          <span>{dayHalves.wakeTimeStr}</span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-lg font-mono font-bold text-indigo-300 tabular-nums leading-none">
                        {dayHalves.sleepDurationFormatted}
                      </span>
                      <span className="block text-[9px] text-zinc-400 uppercase tracking-wider mt-1">
                        Sleep
                      </span>
                    </div>
                  </div>

                  {/* 1st Half & 2nd Half of Day */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-amber-500/[0.07] border border-amber-400/20 space-y-1">
                      <span className="text-[10px] text-amber-300 uppercase font-semibold tracking-wider block">
                        1st Half
                      </span>
                      <p className="font-bold text-white font-mono text-[11px] sm:text-xs tabular-nums">
                        {dayHalves.firstHalfWindow}
                      </p>
                      <p className="text-[10px] text-zinc-400 tabular-nums">
                        {formatDurationHM(dayHalves.halfAwakeMinutes)} span
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-500/[0.07] border border-emerald-400/20 space-y-1">
                      <span className="text-[10px] text-emerald-300 uppercase font-semibold tracking-wider block">
                        2nd Half
                      </span>
                      <p className="font-bold text-white font-mono text-[11px] sm:text-xs tabular-nums">
                        {dayHalves.secondHalfWindow}
                      </p>
                      <p className="text-[10px] text-zinc-400 tabular-nums">
                        {formatDurationHM(dayHalves.awakeDurationMinutes - dayHalves.halfAwakeMinutes)} span
                      </p>
                    </div>
                  </div>

                  {/* 4-Hour Wake Alerts Progress Pills */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-zinc-400 font-medium flex items-center gap-1.5">
                      <Bell className="w-3 h-3 text-indigo-400" />
                      <span>4-Hour Alert Schedule</span>
                    </span>
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      {wake4HourStatus.milestones.map((m) => (
                        <div
                          key={m.hourOffset}
                          className={`py-2 px-1 rounded-xl border text-[10px] font-mono tabular-nums transition-colors ${
                            m.isSent
                              ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                              : m.isPast
                              ? "bg-indigo-500/15 border-indigo-400/35 text-indigo-200"
                              : "bg-white/[0.03] border-white/[0.08] text-zinc-400"
                          }`}
                        >
                          <span className="block font-bold">+{m.hourOffset}h</span>
                          <span className="block text-[9px] truncate mt-0.5">{m.timeStr}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Delete Current Result */}
                  <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2">
                    {confirmDeleteDate === selectedDate ? (
                      <div className="w-full flex items-center justify-between gap-2 p-2 rounded-xl bg-red-950/40 border border-red-500/30">
                        <span className="text-xs text-red-300 font-semibold flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                          Clear this sleep log?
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
                            className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg transition-colors"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="text-[11px] text-zinc-500">
                          Re-record with Sleep or Wake Log above
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDate(selectedDate)}
                          className="px-2.5 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 text-xs font-semibold border border-red-500/20 transition-colors flex items-center gap-1.5 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                /* How the 8h Cycle works right now */
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    8-Hour Cycle Preview
                  </p>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 text-zinc-300 tabular-nums">
                      <span className="flex items-center gap-1.5 text-indigo-300 font-medium">
                        <Moon className="w-3.5 h-3.5" />
                        Sleep now
                      </span>
                      <span className="font-mono text-[11px] text-zinc-200">
                        {projectedSleepCycle.sleepStr} → wake {projectedSleepCycle.wakeStr}
                      </span>
                    </div>
                    <div className="h-px bg-white/[0.06]" />
                    <div className="flex items-center justify-between gap-2 text-zinc-300 tabular-nums">
                      <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                        <Sun className="w-3.5 h-3.5" />
                        Wake now
                      </span>
                      <span className="font-mono text-[11px] text-zinc-200">
                        {projectedWakeCycle.bedStr} → half {projectedWakeCycle.halfStr}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Optional Second Half Note before sleep */}
              {!hasRecordedSleepToday && !(record.secondHalfLog || record.sittingNotes) && (
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200">
                      Before-sleep note
                    </span>
                    <span className="text-[10px] text-zinc-500">Optional</span>
                  </div>
                  <textarea
                    rows={2}
                    value={record.secondHalfLog || record.sittingNotes || ""}
                    onChange={(e) =>
                      onUpdateRecord({
                        secondHalfLog: e.target.value,
                        sittingNotes: e.target.value
                      })
                    }
                    placeholder="Log what you finished in the 2nd half..."
                    className="w-full text-xs rounded-xl bg-black/40 border border-white/10 p-2.5 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-400 resize-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Collapsible Utilities Group */}
          <div className="space-y-2 pt-1">
            {/* Manual Adjustment */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowManualAdjust(!showManualAdjust)}
                className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors"
              >
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Adjust Bedtime &amp; Wake Time</span>
                </span>
                {showManualAdjust ? (
                  <ChevronUp className="w-4 h-4 text-zinc-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                )}
              </button>

              {showManualAdjust && (
                <div className="p-3.5 border-t border-white/[0.07] space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="manual-bedtime" className="text-[11px] text-zinc-400 block mb-1">
                        Bedtime
                      </label>
                      <input
                        id="manual-bedtime"
                        type="time"
                        value={manualBedtime}
                        onChange={(e) => setManualBedtime(e.target.value)}
                        className="w-full min-h-[40px] bg-black/40 border border-white/10 rounded-xl px-2.5 text-white font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
                      />
                    </div>
                    <div>
                      <label htmlFor="manual-waketime" className="text-[11px] text-zinc-400 block mb-1">
                        Wake Time
                      </label>
                      <input
                        id="manual-waketime"
                        type="time"
                        value={manualWakeTime}
                        onChange={(e) => setManualWakeTime(e.target.value)}
                        className="w-full min-h-[40px] bg-black/40 border border-white/10 rounded-xl px-2.5 text-white font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveManualTimes}
                    className="w-full min-h-[40px] rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors"
                  >
                    Save &amp; Calculate Halves
                  </button>
                </div>
              )}
            </div>

            {/* Tracked Nights History */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors"
              >
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Tracked Nights ({nightCount})</span>
                </span>
                {showHistory ? (
                  <ChevronUp className="w-4 h-4 text-zinc-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                )}
              </button>

              {showHistory && (
                <div className="p-3 border-t border-white/[0.07] space-y-2 max-h-52 overflow-y-auto">
                  {trackedNights.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-3 text-center">
                      No nights logged yet. Tap Sleep Log or Wake Log above.
                    </p>
                  ) : (
                    trackedNights.map((night) => (
                      <div
                        key={night.date}
                        className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-200 font-mono">{night.date}</span>
                            <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-mono text-[10px] tabular-nums">
                              {night.sleepDurationFormatted}
                            </span>
                          </div>
                          <p className="text-[10px] text-zinc-400 font-mono tabular-nums mt-0.5">
                            {night.bedtimeStr} → {night.wakeTimeStr} • Half {night.halfTimeStr}
                          </p>
                        </div>

                        {confirmDeleteDate === night.date ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDate(null)}
                              className="px-2 py-1 text-[10px] text-zinc-400 hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSpecificNight(night.date)}
                              className="px-2 py-1 bg-red-600 hover:bg-red-500 text-white font-bold text-[10px] rounded-md"
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDate(night.date)}
                            aria-label={`Delete sleep record for ${night.date}`}
                            className="p-2 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors shrink-0"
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

            {/* 4-Hour Phone Reminders */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowPushPanel(!showPushPanel)}
                className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors"
              >
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-amber-400" />
                  <span>4-Hour Phone Reminders</span>
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      pushSupport.permission === "granted"
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
                        : "bg-amber-500/15 text-amber-300 border border-amber-500/25"
                    }`}
                  >
                    {pushSupport.permission === "granted" ? "Active" : "Setup"}
                  </span>
                  {showPushPanel ? (
                    <ChevronUp className="w-4 h-4 text-zinc-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-zinc-400" />
                  )}
                </div>
              </button>

              {showPushPanel && (
                <div className="p-3.5 border-t border-white/[0.07] space-y-2.5">
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Every 4 hours after you wake up, a push alert lists pending ML, Rust, sitting hours, and college study tasks.
                  </p>
                  <button
                    type="button"
                    onClick={handleRunPushTest}
                    disabled={isTestingPush}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isTestingPush ? "Sending..." : "Send Test Alert to Phone"}</span>
                  </button>
                  {testPushStatus && (
                    <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-zinc-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span>{testPushStatus}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/[0.08] flex items-center justify-between">
          <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
            {nightCount} {nightCount === 1 ? "night" : "nights"} tracked
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
