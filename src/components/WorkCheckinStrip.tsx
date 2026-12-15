"use client";

import React from "react";
import { AlarmClock, CheckCircle2, XCircle, Clock, MinusCircle, Volume2 } from "lucide-react";
import { DailyTrackingRecord, AlarmSlotId } from "@/types/tracker";
import { calculateSixDailyAlarms, DailyAlarmSlot } from "@/lib/sleepSchedule";

interface WorkCheckinStripProps {
  dateStr: string;
  record: DailyTrackingRecord;
  onTestAlarm?: (slot: DailyAlarmSlot) => void;
}

export const WorkCheckinStrip: React.FC<WorkCheckinStripProps> = ({
  dateStr,
  record,
  onTestAlarm
}) => {
  const alarms = calculateSixDailyAlarms(record.sleepStartTime, record.sleepEndTime, dateStr);
  const triggered = record.alarmsTriggeredToday || [];
  const checkins = record.workCheckins || {};

  const resetSlots = alarms.filter((a) => a.type === "reset");
  const checkinSlots = alarms.filter((a) => a.type === "checkin");

  const workingCount = checkinSlots.filter((s) => checkins[s.id]?.status === "working").length;

  return (
    <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-900/70 backdrop-blur-sm p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <AlarmClock className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Daily 6-Alarm Focus Schedule
            </div>
            <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
              2 Reset Timers (3m) • 4 Work Check-ins (30s) • {workingCount}/4 working
            </div>
          </div>
        </div>

        {onTestAlarm && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTestAlarm(resetSlots[0])}
              className="px-2 py-1 rounded-lg text-[10px] font-medium bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60 flex items-center gap-1 transition-colors"
              title="Test 3-minute continuous Reset-to-Work alarm"
            >
              <Volume2 className="w-3 h-3" />
              <span>Test 3m Reset</span>
            </button>
            <button
              type="button"
              onClick={() => onTestAlarm(checkinSlots[0])}
              className="px-2 py-1 rounded-lg text-[10px] font-medium bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60 flex items-center gap-1 transition-colors"
              title="Test 30-second Working-or-Not check-in alarm"
            >
              <Volume2 className="w-3 h-3" />
              <span>Test 30s Check</span>
            </button>
          </div>
        )}
      </div>

      {/* 2 Reset Timers + 4 Check-in Dots */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
        {alarms.map((slot) => {
          const entry = checkins[slot.id as AlarmSlotId];
          const wasTriggered = triggered.includes(slot.id);

          if (slot.type === "reset") {
            return (
              <div
                key={slot.id}
                className={`px-2 py-1.5 rounded-xl border text-[10px] flex items-center justify-between gap-1 ${
                  wasTriggered
                    ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                    : "bg-zinc-50/80 dark:bg-zinc-800/50 border-zinc-200/70 dark:border-zinc-700/60 text-zinc-600 dark:text-zinc-400"
                }`}
              >
                <span className="font-semibold truncate">{slot.shortLabel}</span>
                <span className="font-mono text-[9px] opacity-80 shrink-0">
                  {slot.scheduledTimeStr}
                </span>
              </div>
            );
          }

          let badgeStyle =
            "bg-zinc-50/80 dark:bg-zinc-800/50 border-zinc-200/70 dark:border-zinc-700/60 text-zinc-600 dark:text-zinc-400";
          let Icon = Clock;

          if (entry?.status === "working") {
            badgeStyle =
              "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300";
            Icon = CheckCircle2;
          } else if (entry?.status === "not_working") {
            badgeStyle =
              "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300";
            Icon = XCircle;
          } else if (entry?.status === "missed") {
            badgeStyle =
              "bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400";
            Icon = MinusCircle;
          }

          return (
            <div
              key={slot.id}
              className={`px-2 py-1.5 rounded-xl border text-[10px] flex items-center justify-between gap-1 ${badgeStyle}`}
              title={`${slot.label} (${slot.scheduledTimeStr})${entry ? ` — ${entry.status.replace("_", " ")}` : ""}`}
            >
              <span className="flex items-center gap-1 font-semibold truncate">
                <Icon className="w-3 h-3 shrink-0" />
                <span>{slot.shortLabel}</span>
              </span>
              <span className="font-mono text-[9px] opacity-80 shrink-0">
                {slot.scheduledTimeStr}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
