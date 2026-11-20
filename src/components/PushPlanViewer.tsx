"use client";

import React, { useState, useEffect } from "react";
import {
  Bell,
  Sparkles,
  Send,
  CheckCircle2,
  ChevronRight,
  Clock,
  Smartphone,
  Check,
  Calculator
} from "lucide-react";
import {
  generateDailyNotification,
  getMandatorySlotNotification,
  MANDATORY_PUSH_SLOTS,
  MandatoryPushSlot
} from "@/data/pushNotificationsPlan";
import { getCollegePlanForDate } from "@/data/collegeStudyPlan";
import { getExamEventOnDate } from "@/data/examSchedule";
import { getLunarObservance } from "@/data/lunarCalendar";
import { formatNiceDate, getDayOfWeekName } from "@/lib/dateUtils";
import {
  getPushSupportInfo,
  PushSupportInfo,
  triggerMandatorySlotTestPush,
  playAppleHapticChime
} from "@/lib/notifications";

interface PushPlanViewerProps {
  onSendTestNotification: () => Promise<void>;
  isSendingTest?: boolean;
  pushStatus?: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onNavigateToTrackerDate?: (date: string) => void;
  syncPasscode?: string;
}

export const PushPlanViewer: React.FC<PushPlanViewerProps> = ({
  onSendTestNotification,
  isSendingTest = false,
  pushStatus,
  selectedDate,
  onSelectDate,
  onNavigateToTrackerDate,
  syncPasscode = "TRACKER-2026"
}) => {
  const [filterMonth, setFilterMonth] = useState<"nov" | "dec">("nov");
  const [viewDate, setViewDate] = useState<string>(selectedDate || "2026-11-16");
  const [supportInfo, setSupportInfo] = useState<PushSupportInfo | null>(null);
  const [slotTesting, setSlotTesting] = useState<string | null>(null);
  const [slotStatus, setSlotStatus] = useState<string | null>(null);

  useEffect(() => {
    setSupportInfo(getPushSupportInfo());
  }, []);

  // Dates for November (16 to 30) & December (1 to 31)
  const novDates = Array.from({ length: 15 }, (_, i) => {
    const d = (16 + i).toString().padStart(2, "0");
    return `2026-11-${d}`;
  });

  const decDates = Array.from({ length: 31 }, (_, i) => {
    const d = (1 + i).toString().padStart(2, "0");
    return `2026-12-${d}`;
  });

  const activeDates = filterMonth === "nov" ? novDates : decDates;
  const currentPlan = generateDailyNotification(viewDate);
  const collegeUnit = getCollegePlanForDate(viewDate);
  const exam = getExamEventOnDate(viewDate);
  const lunar = getLunarObservance(viewDate);

  const handleTestSlot = async (slot: MandatoryPushSlot | "calculator") => {
    setSlotTesting(slot);
    setSlotStatus(`Triggering ${slot} notification...`);
    playAppleHapticChime();

    try {
      const res = await triggerMandatorySlotTestPush(slot, syncPasscode);
      if (res.success) {
        setSlotStatus(`Delivered: ${res.title || "Notification sent!"}`);
      } else {
        setSlotStatus(`Notice: ${res.message}`);
      }
    } catch (err) {
      setSlotStatus(`Error: ${String(err)}`);
    } finally {
      setSlotTesting(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header with Live Test Action */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-blue-500/10 border border-blue-200/70 dark:border-blue-900/40 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Bell className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 flex-wrap">
              <span>Independent Push Notifications</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-300 dark:border-emerald-800">
                Works When App Is Closed
              </span>
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Mandatory alerts at <strong>7:00 AM</strong>, <strong>12:30 PM</strong>, <strong>5:30 PM</strong> &amp; <strong>9:00 PM</strong> + 4h wake calculator
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSendTestNotification}
          disabled={isSendingTest}
          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{isSendingTest ? "Sending..." : "Test Push"}</span>
        </button>
      </div>

      {(pushStatus || slotStatus) && (
        <div className="p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-mono text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
          <span>{slotStatus || pushStatus}</span>
        </div>
      )}

      {/* iOS PWA Standalone Helper Tip */}
      {supportInfo?.needsHomeScreenInstall && (
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-amber-950 dark:text-amber-100">iPhone / iPad Independent Push Setup</p>
            <p className="text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-200/90">
              Apple requires saving this app to your Home Screen: Tap Safari&apos;s <strong>Share</strong> button (square with arrow up) ➔ <strong>&apos;Add to Home Screen&apos;</strong>, then open Check me from your Home Screen to receive notifications even when the app is completely closed.
            </p>
          </div>
        </div>
      )}

      {/* Month Filter Selector */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setFilterMonth("nov");
            setViewDate("2026-11-16");
          }}
          className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
            filterMonth === "nov"
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-sm"
              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200"
          }`}
        >
          November 2026 (Midterms &amp; Ground Zero)
        </button>
        <button
          type="button"
          onClick={() => {
            setFilterMonth("dec");
            setViewDate("2026-12-01");
          }}
          className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
            filterMonth === "dec"
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-sm"
              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200"
          }`}
        >
          December 2026 (Revision &amp; Finals)
        </button>
      </div>

      {/* Date Carousel Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5">
        {activeDates.map((dStr) => {
          const isCurrent = dStr === viewDate;
          const dayNum = dStr.slice(8);
          const hasExam = Boolean(getExamEventOnDate(dStr));
          const hasLunar = Boolean(getLunarObservance(dStr));

          return (
            <button
              key={dStr}
              type="button"
              onClick={() => {
                setViewDate(dStr);
                onSelectDate(dStr);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold flex-shrink-0 transition-all flex items-center gap-1 border ${
                isCurrent
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm scale-105"
                  : hasExam
                  ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
                  : hasLunar
                  ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                  : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50"
              }`}
            >
              <span>{dayNum}</span>
              {hasExam && <span>🎯</span>}
              {hasLunar && <span>🌕</span>}
            </button>
          );
        })}
      </div>

      {/* Detail Plan for the Selected Day */}
      <div className="bg-white dark:bg-[#151518] rounded-2xl border border-zinc-200/90 dark:border-zinc-800/90 p-4 space-y-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-0.5">
              <span className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">
                {getDayOfWeekName(viewDate)}
              </span>
              <span className="text-xs text-zinc-400">•</span>
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {formatNiceDate(viewDate)}
              </span>
              {exam && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700">
                  Exam: {exam.code}
                </span>
              )}
              {lunar && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-300">
                  {lunar.symbols.join(" ")} {lunar.observance}
                </span>
              )}
            </div>
            <h4 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
              1-Hour College Unit: {collegeUnit.subjectCode} Unit {collegeUnit.unitNumber}
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {collegeUnit.unitTitle} (Cycle {collegeUnit.cycleNumber})
            </p>
          </div>

          {onNavigateToTrackerDate && (
            <button
              type="button"
              onClick={() => onNavigateToTrackerDate(viewDate)}
              className="text-xs px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 border border-blue-200 dark:border-blue-800 flex items-center gap-1"
            >
              <span>Track</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 4 Mandatory Scheduled Notifications + Calculator */}
        <div className="space-y-3 text-xs">
          {/* Slot 1: 7:00 AM Mandatory Morning Routine */}
          <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/50 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                <Clock className="w-3.5 h-3.5" />
                <span>1. Mandatory: 7:00 AM Morning Points Allotment</span>
              </span>
              <button
                type="button"
                onClick={() => handleTestSlot("7am")}
                disabled={slotTesting === "7am"}
                className="px-2 py-0.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-medium transition-colors"
              >
                {slotTesting === "7am" ? "Testing..." : "Test 7 AM"}
              </button>
            </div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              {currentPlan.sevenAmBrief.title}
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-relaxed">
              {currentPlan.sevenAmBrief.body}
            </p>
          </div>

          {/* Slot 2: 12:30 PM Mandatory Midday Check */}
          <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Clock className="w-3.5 h-3.5" />
                <span>2. Mandatory: 12:30 PM Midday Check-in &amp; First Half</span>
              </span>
              <button
                type="button"
                onClick={() => handleTestSlot("1230pm")}
                disabled={slotTesting === "1230pm"}
                className="px-2 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-medium transition-colors"
              >
                {slotTesting === "1230pm" ? "Testing..." : "Test 12:30 PM"}
              </button>
            </div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              {currentPlan.twelveThirtyCheck.title}
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-relaxed">
              {currentPlan.twelveThirtyCheck.body}
            </p>
          </div>

          {/* Slot 3: 5:30 PM Mandatory College 1h Check */}
          <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/50 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                <Clock className="w-3.5 h-3.5" />
                <span>3. Mandatory: 5:30 PM College Study &amp; Sitting Target</span>
              </span>
              <button
                type="button"
                onClick={() => handleTestSlot("530pm")}
                disabled={slotTesting === "530pm"}
                className="px-2 py-0.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-medium transition-colors"
              >
                {slotTesting === "530pm" ? "Testing..." : "Test 5:30 PM"}
              </button>
            </div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              {currentPlan.fiveThirtyCheck.title}
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-relaxed">
              {currentPlan.fiveThirtyCheck.body}
            </p>
          </div>

          {/* Slot 4: 9:00 PM Mandatory Night Wrap-up */}
          <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-900/50 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400">
                <Clock className="w-3.5 h-3.5" />
                <span>4. Mandatory: 9:00 PM Night Wrap-up &amp; Streak Defense</span>
              </span>
              <button
                type="button"
                onClick={() => handleTestSlot("9pm")}
                disabled={slotTesting === "9pm"}
                className="px-2 py-0.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-medium transition-colors"
              >
                {slotTesting === "9pm" ? "Testing..." : "Test 9:00 PM"}
              </button>
            </div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              {currentPlan.ninePmCheck.title}
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-relaxed">
              {currentPlan.ninePmCheck.body}
            </p>
          </div>

          {/* 5. Dynamic Wake Calculator ("on it calculato") */}
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                <Calculator className="w-3.5 h-3.5 text-indigo-500" />
                <span>Dynamic Post-Wake Calculator (Every 4 Hours)</span>
              </span>
              <button
                type="button"
                onClick={() => handleTestSlot("calculator")}
                disabled={slotTesting === "calculator"}
                className="px-2 py-0.5 rounded-lg bg-zinc-800 dark:bg-zinc-200 hover:bg-zinc-900 text-white dark:text-zinc-900 text-[10px] font-medium transition-colors"
              >
                {slotTesting === "calculator" ? "Testing..." : "Test Calculator"}
              </button>
            </div>
            <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-relaxed">
              In addition to the 4 mandatory fixed checkpoints, the wake calculator evaluates your exact wake time and pushes alerts at 4h, 8h, and 12h intervals with your exact remaining targets.
            </p>
          </div>
        </div>

        {/* Must-pass Formula & Blueprint */}
        <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-900/30 text-xs space-y-1">
          <span className="font-semibold text-blue-900 dark:text-blue-300 block">
            Target Formula for 1h Block:
          </span>
          <p className="font-mono text-xs text-zinc-800 dark:text-zinc-200 bg-white/70 dark:bg-black/30 p-2 rounded-lg border border-blue-200/40 dark:border-blue-900/40">
            {collegeUnit.keyFormulaOrDiagram}
          </p>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 pt-0.5">
            <strong>Key Questions:</strong> {collegeUnit.passStrategyTips.join(" • ")}
          </p>
        </div>
      </div>
    </div>
  );
};
