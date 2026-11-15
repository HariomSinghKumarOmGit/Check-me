"use client";

import React, { useState, useEffect } from "react";
import { AlertCircle, Clock, GraduationCap, Check, FastForward } from "lucide-react";
import { EXAM_START_DATE, isBeforeDec1 } from "@/lib/scoring";
import { DailyTrackingRecord } from "@/types/tracker";

interface ExamCountdownBannerProps {
  record: DailyTrackingRecord;
  selectedDate: string;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
}

export const ExamCountdownBanner: React.FC<ExamCountdownBannerProps> = ({
  record,
  selectedDate,
  onUpdateRecord
}) => {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  const beforeDec1 = isBeforeDec1(selectedDate);
  const collegeStudyMins = record.collegeStudyMinutes || 0;
  const isCollegeDone = collegeStudyMins >= 60;
  const isSkipped = Boolean(record.collegeSkipped);

  useEffect(() => {
    function calculateCountdown() {
      const examDate = new Date(`${EXAM_START_DATE}T09:00:00`);
      const now = new Date();
      const diff = examDate.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / (1000 * 60)) % 60);
      const seconds = Math.floor((diff / 1000) % 60);

      setTimeLeft({ days, hours, minutes, seconds });
    }

    calculateCountdown();
    const interval = setInterval(calculateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="clean-card rounded-xl p-4 sm:p-5 shadow-sm border clean-border">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Exam Alert */}
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 border clean-border flex items-center justify-center flex-shrink-0 text-zinc-900 dark:text-zinc-100 font-mono text-xs font-bold">
            !
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                Exams 16 Dec
              </span>
              <span className="text-xs text-zinc-500 font-mono">College Studies Allotment</span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
              1 Hour College Study Allotted Daily
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {beforeDec1 ? (
                <span>Before Dec 1: Flexible allotment (skippable with full credit).</span>
              ) : (
                <span>From Dec 1: Mandatory 1 hour included in daily evaluation.</span>
              )}
            </p>
          </div>
        </div>

        {/* Center: Countdown Ticker */}
        <div className="flex items-center justify-center gap-2 bg-zinc-50 dark:bg-zinc-900 border clean-border rounded-lg px-3 py-1.5 font-mono">
          <div className="text-center">
            <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{timeLeft.days}</span>
            <span className="text-[9px] text-zinc-400 block uppercase">Days</span>
          </div>
          <span className="text-zinc-400 font-bold">:</span>
          <div className="text-center">
            <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{String(timeLeft.hours).padStart(2, "0")}</span>
            <span className="text-[9px] text-zinc-400 block uppercase">Hrs</span>
          </div>
          <span className="text-zinc-400 font-bold">:</span>
          <div className="text-center">
            <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{String(timeLeft.minutes).padStart(2, "0")}</span>
            <span className="text-[9px] text-zinc-400 block uppercase">Min</span>
          </div>
          <span className="text-zinc-400 font-bold">:</span>
          <div className="text-center">
            <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{String(timeLeft.seconds).padStart(2, "0")}</span>
            <span className="text-[9px] text-zinc-400 block uppercase">Sec</span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              if (isCollegeDone) {
                onUpdateRecord({ collegeStudyMinutes: 0, collegeSkipped: false });
              } else {
                onUpdateRecord({ collegeStudyMinutes: 60, collegeSkipped: false });
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition border ${
              isCollegeDone
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 border-zinc-900 dark:border-zinc-100"
                : "clean-card text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{isCollegeDone ? "✓ 1h Completed" : "Mark 1h Done"}</span>
          </button>

          {beforeDec1 && (
            <button
              onClick={() => {
                onUpdateRecord({
                  collegeSkipped: !isSkipped,
                  collegeStudyMinutes: !isSkipped ? 0 : record.collegeStudyMinutes
                });
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono transition border ${
                isSkipped
                  ? "bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border-zinc-300 dark:border-zinc-700 font-semibold"
                  : "border-transparent text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
              }`}
              title="Skip before Dec 1 with full credit"
            >
              <FastForward className="w-3 h-3" />
              <span>{isSkipped ? "Skipped (Full Credit)" : "Skip Today"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
