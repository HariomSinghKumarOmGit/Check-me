"use client";

import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Sparkles,
  ExternalLink,
  BookOpen,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText
} from "lucide-react";
import { DailyTrackingRecord, StudyState } from "@/types/tracker";
import { LUNAR_OBSERVANCES_2026, LunarObservance, getLunarObservance } from "@/data/lunarCalendar";
import { calculateDailyScore } from "@/lib/scoring";
import { formatDateKey, parseDateKey, formatNiceDate, getDayOfWeekName, getDaysDiff } from "@/lib/dateUtils";
import { getMLPlanForDay, getMLDayForDate } from "@/data/syllabus";

interface NotionCalendarViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  dailyRecords: Record<string, DailyTrackingRecord>;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  onNavigateToTrackerDate?: (date: string) => void;
}

export const NotionCalendarView: React.FC<NotionCalendarViewProps> = ({
  selectedDate,
  onSelectDate,
  dailyRecords,
  onUpdateRecord,
  onNavigateToTrackerDate
}) => {
  // Default calendar to selectedDate's month/year (e.g., Dec 2026)
  const initialDate = parseDateKey(selectedDate || formatDateKey(new Date()));
  const [currentYear, setCurrentYear] = useState<number>(initialDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(initialDate.getMonth());
  const [inspectDate, setInspectDate] = useState<string>(selectedDate || formatDateKey(new Date()));

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    const today = new Date();
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    const todayStr = formatDateKey(today);
    setInspectDate(todayStr);
    onSelectDate(todayStr);
  };

  // Generate 7x6 or 7x5 month grid aligned to Monday
  const buildMonthGrid = (year: number, month: number) => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // Day of week: 0 is Sun, 1 is Mon... convert to Monday-first (0 is Mon, 6 is Sun)
    const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7;
    const totalDaysInMonth = lastDayOfMonth.getDate();

    const cells: {
      dateStr: string;
      dayOfMonth: number;
      isCurrentMonth: boolean;
      observance?: LunarObservance;
      record?: DailyTrackingRecord;
      isExam?: boolean;
    }[] = [];

    // Prev month padding
    const prevMonthLastDate = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDate - i;
      const prevDate = new Date(year, month - 1, dayNum);
      const dateStr = formatDateKey(prevDate);
      cells.push({
        dateStr,
        dayOfMonth: dayNum,
        isCurrentMonth: false,
        observance: getLunarObservance(dateStr),
        record: dailyRecords[dateStr]
      });
    }

    // Current month days
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const curDate = new Date(year, month, d);
      const dateStr = formatDateKey(curDate);
      const isExam = dateStr === "2026-12-16";
      cells.push({
        dateStr,
        dayOfMonth: d,
        isCurrentMonth: true,
        observance: getLunarObservance(dateStr),
        record: dailyRecords[dateStr],
        isExam
      });
    }

    // Next month padding to fill out 35 or 42 grid cells
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let n = 1; n <= remaining; n++) {
      const nextDate = new Date(year, month + 1, n);
      const dateStr = formatDateKey(nextDate);
      cells.push({
        dateStr,
        dayOfMonth: n,
        isCurrentMonth: false,
        observance: getLunarObservance(dateStr),
        record: dailyRecords[dateStr]
      });
    }

    return cells;
  };

  const gridCells = buildMonthGrid(currentYear, currentMonth);
  const selectedObservance = getLunarObservance(inspectDate);
  const activeRecord = dailyRecords[inspectDate];
  const scoreInfo = activeRecord ? calculateDailyScore(activeRecord) : null;
  const calculatedMLDay = activeRecord?.mlDayNumber || getMLDayForDate(inspectDate);
  const inspectMLPlan = getMLPlanForDay(calculatedMLDay);
  const todayStr = formatDateKey(new Date());

  const handleCellClick = (dateStr: string) => {
    setInspectDate(dateStr);
    onSelectDate(dateStr);
  };

  return (
    <div className="space-y-4">
      {/* Notion / Google Calendar Container */}
      <div className="bg-white dark:bg-[#151518] rounded-2xl border border-zinc-200/90 dark:border-zinc-800/90 shadow-sm overflow-hidden">
        {/* Calendar Navigation & Month Header */}
        <div className="p-3.5 sm:p-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600/10 dark:bg-blue-400/15 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <CalendarIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                <span>{monthNames[currentMonth]} {currentYear}</span>
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                  IST (New Delhi)
                </span>
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Panchang Tithis &amp; Lunar Calendar
              </p>
            </div>
          </div>

          {/* Month Jump Shortcuts & Arrows */}
          <div className="flex items-center gap-1.5">
            <div className="hidden sm:flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => {
                  setCurrentYear(2026);
                  setCurrentMonth(11); // Dec
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  currentMonth === 11 && currentYear === 2026
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                Dec 2026
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentYear(2027);
                  setCurrentMonth(0); // Jan
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  currentMonth === 0 && currentYear === 2027
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                Jan 2027
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentYear(2026);
                  setCurrentMonth(10); // Nov
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  currentMonth === 10 && currentYear === 2026
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                Nov 2026
              </button>
            </div>

            <button
              type="button"
              onClick={handleJumpToToday}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/80 transition-colors"
            >
              Today
            </button>

            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lunar Observance Legend Bar with Full Moon, Half Moon, and Wolf Face */}
        <div className="px-3.5 py-2 bg-zinc-50/70 dark:bg-zinc-900/40 border-b border-zinc-200/70 dark:border-zinc-800/70 flex items-center gap-3 overflow-x-auto text-[11px] text-zinc-600 dark:text-zinc-400">
          <span className="font-semibold text-zinc-800 dark:text-zinc-200 flex-shrink-0">
            Symbols:
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-800 dark:text-yellow-300 border border-yellow-400/40 flex-shrink-0">
            <span>🌕</span>
            <span>Full Moon (Purnima)</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-400/40 flex-shrink-0">
            <span>🌓</span>
            <span>Half Moon (Kalashtami)</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-800 dark:text-rose-300 border border-rose-400/40 flex-shrink-0">
            <span>🐺</span>
            <span>Wolf Face (Kalabhairav Jayanti)</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-800 dark:text-purple-300 border border-purple-400/40 flex-shrink-0">
            <span>🌑 🐺</span>
            <span>New Moon (Amavasya)</span>
          </span>
        </div>

        {/* Day of Week Headers (Mon to Sun) */}
        <div className="grid grid-cols-7 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-100/50 dark:bg-zinc-900/60 text-center text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 py-2">
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
          <div>Sun</div>
        </div>

        {/* 7-Column Month Grid (Google Calendar / Notion style) */}
        <div className="grid grid-cols-7 divide-x divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {gridCells.map((cell) => {
            const isToday = cell.dateStr === todayStr;
            const isSelected = cell.dateStr === inspectDate;
            const hasObservance = Boolean(cell.observance);

            return (
              <div
                key={cell.dateStr}
                onClick={() => handleCellClick(cell.dateStr)}
                className={`min-h-[70px] sm:min-h-[85px] p-1.5 flex flex-col justify-between transition-colors cursor-pointer relative ${
                  !cell.isCurrentMonth
                    ? "bg-zinc-50/40 dark:bg-zinc-950/20 text-zinc-400 dark:text-zinc-600"
                    : isSelected
                    ? "bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-inset ring-blue-500/60"
                    : "hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                }`}
              >
                {/* Top Row: Date Number & Badges */}
                <div className="flex items-start justify-between">
                  <span
                    className={`text-xs font-semibold inline-flex items-center justify-center w-5 h-5 rounded-full ${
                      isToday
                        ? "bg-blue-600 text-white font-bold shadow-sm"
                        : cell.isCurrentMonth
                        ? "text-zinc-800 dark:text-zinc-200"
                        : "text-zinc-400 dark:text-zinc-600"
                    }`}
                  >
                    {cell.dayOfMonth}
                  </span>

                  {/* Symbols preview in corner if observance exists */}
                  {hasObservance && (
                    <div className="flex items-center gap-0.5 text-xs font-bold leading-none animate-pulse">
                      {cell.observance?.symbols.map((sym, idx) => (
                        <span key={idx} title={cell.observance?.observance}>
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Event Chips / Notion Cards inside the Day Cell */}
                <div className="space-y-1 mt-1">
                  {cell.observance && (
                    <div
                      className={`text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-md border truncate leading-tight flex items-center gap-1 shadow-xs ${cell.observance.bgColor} ${cell.observance.textColor} ${cell.observance.borderColor}`}
                      title={`${cell.observance.observance}: ${cell.observance.notes}`}
                    >
                      <span>{cell.observance.symbols.join(" ")}</span>
                      <span className="truncate">{cell.observance.observance}</span>
                    </div>
                  )}

                  {cell.isExam && (
                    <div className="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-red-500/10 dark:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700 truncate">
                      🎯 DSA Exam
                    </div>
                  )}

                  {/* Completion dot if day tracked */}
                  {cell.record && (cell.record.mlCompleted || cell.record.rustCompleted) && (
                    <div className="flex items-center gap-1 text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span className="hidden sm:inline">Tracked</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Notion Inspector / Event Detail Drawer for Selected Date */}
      <div className="bg-white dark:bg-[#151518] rounded-2xl border border-zinc-200/90 dark:border-zinc-800/90 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {getDayOfWeekName(inspectDate)}
              </span>
              <span className="text-xs font-mono text-zinc-400">•</span>
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                {formatNiceDate(inspectDate)}
              </span>
              {inspectDate === todayStr && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-600 text-white">
                  Today
                </span>
              )}
            </div>
            <h4 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
              {selectedObservance ? (
                <span className="flex items-center gap-2">
                  <span>{selectedObservance.symbols.join(" ")}</span>
                  <span>{selectedObservance.observance}</span>
                </span>
              ) : (
                <span>Day Details &amp; Notes</span>
              )}
            </h4>
          </div>

          {/* Jump to Track Button */}
          {onNavigateToTrackerDate && (
            <button
              type="button"
              onClick={() => onNavigateToTrackerDate(inspectDate)}
              className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <span>Track this Day</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Detailed Tithi Timings Card (if an observance falls on this day) */}
        {selectedObservance && (
          <div className={`p-4 rounded-xl border space-y-2.5 ${selectedObservance.bgColor} ${selectedObservance.borderColor}`}>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Drik Panchang Exact Tithi Timings (IST)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="bg-white/80 dark:bg-black/30 p-2.5 rounded-lg border border-zinc-200/50 dark:border-zinc-800/50">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                  Tithi Begins (IST):
                </span>
                <span className="font-bold text-zinc-900 dark:text-zinc-100 text-sm">
                  {selectedObservance.tithiBeginsIST}
                </span>
              </div>

              <div className="bg-white/80 dark:bg-black/30 p-2.5 rounded-lg border border-zinc-200/50 dark:border-zinc-800/50">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                  Tithi Ends (IST):
                </span>
                <span className="font-bold text-zinc-900 dark:text-zinc-100 text-sm">
                  {selectedObservance.tithiEndsIST}
                </span>
              </div>
            </div>

            <div className="text-xs text-zinc-700 dark:text-zinc-300 pt-1">
              <p><strong>Observance Notes:</strong> {selectedObservance.notes}</p>
              {selectedObservance.specialSignificance && (
                <p className="mt-1 opacity-90"><strong>Significance:</strong> {selectedObservance.specialSignificance}</p>
              )}
            </div>
          </div>
        )}

        {/* Syllabus Task & Direct Video Link for Inspected Day */}
        {inspectMLPlan && (
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {inspectMLPlan.title}
                </span>
                {inspectMLPlan.badge && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                    {inspectMLPlan.badge}
                  </span>
                )}
                <span className="text-[10px] text-zinc-400">
                  ({inspectMLPlan.minutes}m)
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-1">{inspectMLPlan.topics}</p>
            </div>
            {inspectMLPlan.videoUrl && (
              <a
                href={inspectMLPlan.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold shadow-sm transition-all flex-shrink-0"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Watch</span>
              </a>
            )}
          </div>
        )}

        {/* Notion-Style Interactive Note Area for this Day */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <span className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-zinc-400" />
              <span>Day Notes (Notion Style)</span>
            </span>

            {/* Quick Note Helper Tags */}
            <div className="flex items-center gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  const current = activeRecord?.sittingNotes || "";
                  const append = current ? `${current}\n• Puja / Vrat: ` : "• Puja / Vrat: ";
                  onUpdateRecord({ sittingNotes: append });
                }}
                className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                + Puja/Vrat
              </button>
              <button
                type="button"
                onClick={() => {
                  const current = activeRecord?.sittingNotes || "";
                  const append = current ? `${current}\n• Study Target: ` : "• Study Target: ";
                  onUpdateRecord({ sittingNotes: append });
                }}
                className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                + Target
              </button>
            </div>
          </div>

          <textarea
            rows={3}
            value={activeRecord?.sittingNotes || ""}
            onChange={(e) => onUpdateRecord({ sittingNotes: e.target.value })}
            placeholder={`Add notes for ${formatNiceDate(inspectDate)} (e.g. Kalabhairav puja timing, fasting, or study tasks)...`}
            className="w-full text-xs rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800/80 p-3 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
          />
        </div>
      </div>
    </div>
  );
};
