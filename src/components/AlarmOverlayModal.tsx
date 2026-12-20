"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlarmClock,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  PenLine,
  PlayCircle,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import {
  ActiveAlarm,
  AlarmPreferences,
  AlarmSlotId,
  DailyTrackingRecord,
  SocialPlatform,
  WorkCheckinStatus,
} from "@/types/tracker";
import {
  getEffectiveAlarmPlaybackConfig,
  SOCIAL_PLATFORM_OPTIONS,
} from "@/lib/alarmDefaults";
import { AlarmPlaybackHandle, startAlarmPlayback } from "@/lib/alarmAudio";

interface AlarmOverlayModalProps {
  alarm: ActiveAlarm | null;
  alarmPreferences: AlarmPreferences;
  record: DailyTrackingRecord;
  onDismiss: (alarm: ActiveAlarm) => void;
  onAnswerCheckin: (slotId: AlarmSlotId, status: WorkCheckinStatus) => void;
  onSnooze?: (alarm: ActiveAlarm) => void;
  onSaveQuickLog: (
    updates: Partial<DailyTrackingRecord>,
    openPanel?: boolean
  ) => void;
  onOpenControlPanel?: () => void;
}

function formatMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const AlarmOverlayModal: React.FC<AlarmOverlayModalProps> = ({
  alarm,
  alarmPreferences,
  record,
  onDismiss,
  onAnswerCheckin,
  onSnooze,
  onSaveQuickLog,
  onOpenControlPanel,
}) => {
  const [remaining, setRemaining] = useState<number>(alarm?.durationSeconds || 0);
  const [isMuted, setIsMuted] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);

  // Quick-capture state for upload/log reminders
  const [uploadIntent, setUploadIntent] = useState<boolean>(true);
  const [firstLog, setFirstLog] = useState<string>("");
  const [secondLog, setSecondLog] = useState<string>("");
  const [whatsInMind, setWhatsInMind] = useState<string>("");
  const [platforms, setPlatforms] = useState<SocialPlatform[]>([]);

  const handleRef = useRef<AlarmPlaybackHandle | null>(null);
  const handledRef = useRef(false);
  const firstLogRef = useRef<HTMLTextAreaElement | null>(null);
  const secondLogRef = useRef<HTMLTextAreaElement | null>(null);
  const mindRef = useRef<HTMLTextAreaElement | null>(null);

  // Seed quick-capture form whenever a new upload_log alarm opens
  useEffect(() => {
    if (!alarm || alarm.kind !== "upload_log") return;
    setUploadIntent(record.uploadIntentToday ?? true);
    setFirstLog(record.firstHalfLog || record.syllabusNotes || "");
    setSecondLog(record.secondHalfLog || record.sittingNotes || "");
    setWhatsInMind(record.whatsInMind || "");
    setPlatforms(
      record.postOnPlatforms && record.postOnPlatforms.length > 0
        ? record.postOnPlatforms
        : alarmPreferences.defaultPostPlatforms || ["x", "linkedin"]
    );

    const t = window.setTimeout(() => {
      if (alarm.uploadKind === "first_log") firstLogRef.current?.focus();
      else if (alarm.uploadKind === "second_log") secondLogRef.current?.focus();
      else if (alarm.uploadKind === "whats_in_mind") mindRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(t);
  }, [alarm?.uid]);

  useEffect(() => {
    if (!alarm) {
      handleRef.current?.stop();
      handleRef.current = null;
      return;
    }

    handledRef.current = false;
    setIsMuted(false);
    setUsedFallback(false);

    const cfg = getEffectiveAlarmPlaybackConfig(alarmPreferences, alarm);
    setRemaining(cfg.durationSeconds);

    const playback = startAlarmPlayback({
      tone: cfg.tone,
      fallbackTone: cfg.fallbackTone,
      volume: cfg.volume,
      vibrate: cfg.vibrate,
      durationSeconds: cfg.durationSeconds,
      speakText: cfg.speakText,
      ttsRate: alarmPreferences.ttsRate,
      onTick: (rem) => setRemaining(rem),
      onFallbackUsed: () => setUsedFallback(true),
      onAutoStop: () => {
        if (handledRef.current) return;
        // For upload_log prompts, silence audio gently without closing so the user finishes typing
        if (alarm.kind === "upload_log") {
          setIsMuted(true);
          return;
        }
        handledRef.current = true;
        if (alarm.kind === "daily" && alarm.dailyType === "checkin" && alarm.slotId) {
          onAnswerCheckin(alarm.slotId, "missed");
        } else {
          onDismiss(alarm);
        }
      },
    });

    handleRef.current = playback;
    return () => {
      playback.stop();
      handleRef.current = null;
    };
  }, [alarm?.uid]);

  if (!alarm) return null;

  const cfg = getEffectiveAlarmPlaybackConfig(alarmPreferences, alarm);
  const progressPct = Math.max(
    0,
    Math.min(100, (remaining / Math.max(1, cfg.durationSeconds)) * 100)
  );
  const snoozeMins = alarmPreferences.snoozeMinutes || 5;

  const toggleMute = () => {
    if (isMuted) {
      handleRef.current?.unmute();
      setIsMuted(false);
    } else {
      handleRef.current?.mute();
      setIsMuted(true);
    }
  };

  const handleDismiss = () => {
    if (handledRef.current) return;
    handledRef.current = true;
    handleRef.current?.stop();
    onDismiss(alarm);
  };

  const handleAnswer = (status: WorkCheckinStatus) => {
    if (handledRef.current || !alarm.slotId) return;
    handledRef.current = true;
    handleRef.current?.stop();
    onAnswerCheckin(alarm.slotId, status);
  };

  const handleSnooze = () => {
    if (handledRef.current || !onSnooze) return;
    handledRef.current = true;
    handleRef.current?.stop();
    onSnooze(alarm);
  };

  const togglePlatform = (p: SocialPlatform) => {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const handleSaveUpload = (openPanel = false) => {
    if (handledRef.current) return;
    handledRef.current = true;
    handleRef.current?.stop();
    onSaveQuickLog(
      {
        uploadIntentToday: uploadIntent,
        firstHalfLog: firstLog,
        syllabusNotes: firstLog,
        secondHalfLog: secondLog,
        sittingNotes: secondLog,
        whatsInMind,
        postOnPlatforms: platforms,
      },
      openPanel
    );
    onDismiss(alarm);
  };

  const handleOpenPanelFromAlert = () => {
    if (handledRef.current) return;
    handledRef.current = true;
    handleRef.current?.stop();
    onDismiss(alarm);
    onOpenControlPanel?.();
  };

  // --- Mode 1: Quick-Capture Prompt (Upload Today / 1st Log / 2nd Log / What's in Mind) ---
  if (alarm.kind === "upload_log") {
    return (
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
        <div className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-indigo-500/40 shadow-2xl shadow-indigo-500/20 overflow-hidden bg-white dark:bg-zinc-900">
          <div className="h-1.5 w-full bg-zinc-200 dark:bg-zinc-800 shrink-0">
            <div
              className="h-full bg-indigo-500 transition-all duration-1000 linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-600/25">
                  <PenLine className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                    <span>{alarm.label}</span>
                    <span>•</span>
                    <span>{alarm.scheduledTimeStr}</span>
                  </div>
                  <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50 mt-0.5 leading-tight">
                    {alarm.title}
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {alarm.body}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute alarm sound" : "Mute alarm sound"}
                className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-zinc-400" /> : <Volume2 className="w-4 h-4 text-indigo-500 animate-pulse" />}
              </button>
            </div>

            {usedFallback && (
              <p className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 px-2.5 py-1.5 rounded-xl">
                Custom audio clip unavailable on this device — playing fallback tone.
              </p>
            )}

            {/* Upload intent toggle */}
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/60 cursor-pointer select-none">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                I need to upload today
              </span>
              <input
                type="checkbox"
                checked={uploadIntent}
                onChange={(e) => setUploadIntent(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 border-zinc-300 dark:border-zinc-600"
              />
            </label>

            {/* 1st Log */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
                <span>1st Log (Morning / First Half)</span>
                <span className="text-[10px] font-normal text-zinc-400">Syncs to daily record</span>
              </label>
              <textarea
                ref={firstLogRef}
                rows={2}
                value={firstLog}
                onChange={(e) => setFirstLog(e.target.value)}
                placeholder="What did you study, build, or finish in the 1st half?"
                className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/70 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
              />
            </div>

            {/* 2nd Log */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
                <span>2nd Log (Afternoon / Evening)</span>
                <span className="text-[10px] font-normal text-zinc-400">Syncs to daily record</span>
              </label>
              <textarea
                ref={secondLogRef}
                rows={2}
                value={secondLog}
                onChange={(e) => setSecondLog(e.target.value)}
                placeholder="What got done in the 2nd half or stream?"
                className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/70 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
              />
            </div>

            {/* What's in mind */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                What&apos;s in mind (Hook / Idea / Caption Note)
              </label>
              <textarea
                ref={mindRef}
                rows={2}
                value={whatsInMind}
                onChange={(e) => setWhatsInMind(e.target.value)}
                placeholder="Raw thought, clip idea, lesson learned, or announcement..."
                className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/70 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
              />
            </div>

            {/* What to post on */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block">
                What to post on
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SOCIAL_PLATFORM_OPTIONS.map((p) => {
                  const active = platforms.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePlatform(p.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        active
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-indigo-400"
                      }`}
                    >
                      {p.short}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => handleSaveUpload(false)}
                className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 transition-all"
              >
                Save Logs &amp; Close
              </button>
              <div className="grid grid-cols-2 gap-2">
                {onOpenControlPanel && (
                  <button
                    type="button"
                    onClick={() => handleSaveUpload(true)}
                    className="py-2 px-3 rounded-xl border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Save &amp; Post Panel</span>
                  </button>
                )}
                {onSnooze ? (
                  <button
                    type="button"
                    onClick={handleSnooze}
                    className="py-2 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Snooze {snoozeMins}m</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="py-2 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-500 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Dismiss
                  </button>
                )}
              </div>
              {onSnooze && (
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="w-full py-1 text-[11px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  Dismiss without saving
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Mode 2: Automation Error & Start Automation Alerts ---
  if (alarm.kind === "automation_error" || alarm.kind === "start_automation") {
    const isError = alarm.kind === "automation_error";
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
        <div
          className={`w-full max-w-sm rounded-3xl border shadow-2xl overflow-hidden bg-white dark:bg-zinc-900 ${
            isError
              ? "border-rose-500/40 shadow-rose-500/20"
              : "border-emerald-500/40 shadow-emerald-500/20"
          }`}
        >
          <div className="h-1.5 w-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className={`h-full transition-all duration-1000 linear ${
                isError ? "bg-rose-500" : "bg-emerald-500"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="p-6 text-center space-y-5 relative">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute alarm sound" : "Mute alarm sound"}
              className="absolute top-3 right-3 w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 animate-pulse" />}
            </button>

            <div className="flex justify-center">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center animate-pulse shadow-lg text-white ${
                  isError
                    ? "bg-rose-600 shadow-rose-600/30"
                    : "bg-emerald-600 shadow-emerald-600/30"
                }`}
              >
                {isError ? (
                  <AlertTriangle className="w-8 h-8 stroke-[2.2]" />
                ) : (
                  <PlayCircle className="w-8 h-8 stroke-[2.2]" />
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                <span>{alarm.label}</span>
                <span>•</span>
                <span>{alarm.scheduledTimeStr}</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
                {alarm.title}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {alarm.body}
              </p>
            </div>

            <div className="py-1">
              <div
                className={`text-3xl font-mono font-bold tabular-nums ${
                  isError
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {formatMMSS(remaining)}
              </div>
              {usedFallback && (
                <p className="text-[10px] text-amber-600 mt-1">
                  Fallback tone active (custom audio unavailable)
                </p>
              )}
            </div>

            <div className="space-y-2">
              {onOpenControlPanel && (
                <button
                  type="button"
                  onClick={handleOpenPanelFromAlert}
                  className={`w-full py-3.5 px-4 rounded-2xl text-white font-semibold text-sm shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 ${
                    isError
                      ? "bg-rose-600 hover:bg-rose-700 shadow-rose-600/25"
                      : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25"
                  }`}
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open Control Panel</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-semibold text-xs transition-colors"
              >
                Acknowledge &amp; Dismiss
              </button>
              {onSnooze && (
                <button
                  type="button"
                  onClick={handleSnooze}
                  className="w-full py-1.5 px-4 rounded-xl text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 flex items-center justify-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Snooze {snoozeMins} min</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Mode 3: Daily Focus / Custom Timer / Priority Alarm ---
  const isRealCheckin =
    alarm.kind === "daily" && alarm.dailyType === "checkin" && Boolean(alarm.slotId);
  const isResetStyle =
    alarm.dailyType === "reset" || alarm.durationSeconds >= 120;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className={`w-full max-w-sm rounded-3xl border shadow-2xl overflow-hidden bg-white dark:bg-zinc-900 ${
          isResetStyle
            ? "border-blue-500/40 shadow-blue-500/20"
            : "border-amber-500/40 shadow-amber-500/20"
        }`}
      >
        <div className="h-1.5 w-full bg-zinc-200 dark:bg-zinc-800">
          <div
            className={`h-full transition-all duration-1000 linear ${
              isResetStyle ? "bg-blue-600" : "bg-amber-500"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-6 text-center space-y-5 relative">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? "Unmute alarm sound" : "Mute alarm sound"}
            className="absolute top-3 right-3 w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 animate-pulse" />}
          </button>

          <div className="flex justify-center">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center animate-pulse shadow-lg ${
                isResetStyle
                  ? "bg-blue-600 text-white shadow-blue-600/30"
                  : "bg-amber-500 text-white shadow-amber-500/30"
              }`}
            >
              {isResetStyle ? (
                <AlarmClock className="w-8 h-8 stroke-[2.2]" />
              ) : (
                <BellRing className="w-8 h-8 stroke-[2.2]" />
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
              <span>
                {alarm.kind === "daily" && alarm.half
                  ? `${alarm.half === 1 ? "1st Half" : "2nd Half"}`
                  : alarm.kind === "priority"
                  ? "Priority"
                  : "Custom Timer"}{" "}
                • {alarm.scheduledTimeStr}
              </span>
            </div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
              {alarm.kind === "daily" && isResetStyle
                ? `Reset to Work (${alarm.half === 1 ? "1st Half" : "2nd Half"})`
                : isRealCheckin
                ? "Are you working right now?"
                : alarm.title}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {alarm.body}
            </p>
          </div>

          <div className="py-2">
            <div
              className={`text-4xl font-mono font-bold tabular-nums tracking-tight ${
                isResetStyle
                  ? "text-blue-600 dark:text-blue-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {formatMMSS(remaining)}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 mt-1">
              {isMuted
                ? "Sound muted"
                : isRealCheckin
                ? "Seconds to respond"
                : "Alarm active until dismissed"}
            </div>
            {usedFallback && (
              <p className="text-[10px] text-amber-600 mt-1">
                Custom audio clip unavailable — playing fallback tone.
              </p>
            )}
          </div>

          {isRealCheckin ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleAnswer("working")}
                  className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/20 transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Yes, Working</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAnswer("not_working")}
                  className="py-3 px-3 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-rose-600/20 transition-all"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Not Working</span>
                </button>
              </div>
              {onSnooze && (
                <button
                  type="button"
                  onClick={handleSnooze}
                  className="w-full py-2 px-4 rounded-xl text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Snooze {snoozeMins} min</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-semibold text-sm shadow-lg shadow-blue-600/25 transition-all"
              >
                {alarm.kind === "daily" ? "Dismiss & Start Working" : "Dismiss Alarm"}
              </button>
              {onSnooze && (
                <button
                  type="button"
                  onClick={handleSnooze}
                  className="w-full py-2 px-4 rounded-xl text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Snooze {snoozeMins} min</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
