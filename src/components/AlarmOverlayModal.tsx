"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlarmClock, BellRing, CheckCircle2, XCircle, Volume2, Clock } from "lucide-react";
import { DailyAlarmSlot } from "@/lib/sleepSchedule";
import { AlarmSlotId, WorkCheckinStatus } from "@/types/tracker";
import { startContinuousAlarm } from "@/lib/notifications";

interface AlarmOverlayModalProps {
  alarm: DailyAlarmSlot | null;
  onDismissReset: (slotId: AlarmSlotId) => void;
  onAnswerCheckin: (slotId: AlarmSlotId, status: WorkCheckinStatus) => void;
  onSnooze?: (alarm: DailyAlarmSlot) => void;
}

function formatMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const AlarmOverlayModal: React.FC<AlarmOverlayModalProps> = ({
  alarm,
  onDismissReset,
  onAnswerCheckin,
  onSnooze
}) => {
  const [remaining, setRemaining] = useState<number>(alarm?.durationSeconds || 0);
  const stopRef = useRef<(() => void) | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (!alarm) {
      stopRef.current?.();
      stopRef.current = null;
      return;
    }

    handledRef.current = false;
    setRemaining(alarm.durationSeconds);

    const stop = startContinuousAlarm(
      alarm.durationSeconds,
      (rem) => setRemaining(rem),
      () => {
        if (handledRef.current) return;
        handledRef.current = true;
        if (alarm.type === "checkin") {
          onAnswerCheckin(alarm.id, "missed");
        } else {
          onDismissReset(alarm.id);
        }
      }
    );

    stopRef.current = stop;
    return () => {
      stop();
      stopRef.current = null;
    };
  }, [alarm, onAnswerCheckin, onDismissReset]);

  if (!alarm) return null;

  const progressPct = Math.max(
    0,
    Math.min(100, (remaining / Math.max(1, alarm.durationSeconds)) * 100)
  );

  const handleDismiss = () => {
    if (handledRef.current) return;
    handledRef.current = true;
    stopRef.current?.();
    onDismissReset(alarm.id);
  };

  const handleAnswer = (status: WorkCheckinStatus) => {
    if (handledRef.current) return;
    handledRef.current = true;
    stopRef.current?.();
    onAnswerCheckin(alarm.id, status);
  };

  const handleSnooze = () => {
    if (handledRef.current || !onSnooze) return;
    handledRef.current = true;
    stopRef.current?.();
    onSnooze(alarm);
  };

  const isReset = alarm.type === "reset";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className={`w-full max-w-sm rounded-3xl border shadow-2xl overflow-hidden bg-white dark:bg-zinc-900 ${
          isReset
            ? "border-blue-500/40 shadow-blue-500/20"
            : "border-amber-500/40 shadow-amber-500/20"
        }`}
      >
        {/* Top Progress Bar */}
        <div className="h-1.5 w-full bg-zinc-200 dark:bg-zinc-800">
          <div
            className={`h-full transition-all duration-1000 linear ${
              isReset ? "bg-blue-600" : "bg-amber-500"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-6 text-center space-y-5">
          {/* Pulsing Icon */}
          <div className="flex justify-center">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center animate-pulse shadow-lg ${
                isReset
                  ? "bg-blue-600 text-white shadow-blue-600/30"
                  : "bg-amber-500 text-white shadow-amber-500/30"
              }`}
            >
              {isReset ? (
                <AlarmClock className="w-8 h-8 stroke-[2.2]" />
              ) : (
                <BellRing className="w-8 h-8 stroke-[2.2]" />
              )}
            </div>
          </div>

          {/* Badge & Title */}
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
              <Volume2 className="w-3 h-3 animate-bounce" />
              <span>
                {alarm.half === 1 ? "1st Half" : "2nd Half"} • {alarm.scheduledTimeStr}
              </span>
            </div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
              {isReset
                ? `Reset to Work (${alarm.half === 1 ? "1st Half" : "2nd Half"})`
                : "Are you working right now?"}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {isReset
                ? "Continuous 3-minute alarm buzzing until you dismiss it."
                : `${alarm.label} • Auto-closes as missed if unanswered in 30s.`}
            </p>
          </div>

          {/* Countdown */}
          <div className="py-2">
            <div
              className={`text-4xl font-mono font-bold tabular-nums tracking-tight ${
                isReset
                  ? "text-blue-600 dark:text-blue-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {formatMMSS(remaining)}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 mt-1">
              {isReset ? "Buzzing until dismissed" : "Seconds to respond"}
            </div>
          </div>

          {/* Actions */}
          {isReset ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-semibold text-sm shadow-lg shadow-blue-600/25 transition-all"
              >
                Dismiss &amp; Start Working
              </button>
              {onSnooze && (
                <button
                  type="button"
                  onClick={handleSnooze}
                  className="w-full py-2 px-4 rounded-xl text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Snooze 5 min</span>
                </button>
              )}
            </div>
          ) : (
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
                  <span>Snooze 5 min</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
