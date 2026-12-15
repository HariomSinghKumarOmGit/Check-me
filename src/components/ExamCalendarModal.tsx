"use client";

import React, { useState } from "react";
import {
  X,
  Calendar,
  Clock,
  Download,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  BookOpen,
  Bell,
  Copy,
  Check,
  Flame,
  Sun
} from "lucide-react";
import { EXAM_SCHEDULE, ExamScheduleEvent, getNextUpcomingExam } from "@/data/examSchedule";
import { playAppleHapticChime } from "@/lib/notifications";

interface ExamCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDateStr: string;
}

export const ExamCalendarModal: React.FC<ExamCalendarModalProps> = ({
  isOpen,
  onClose,
  currentDateStr
}) => {
  const [activeTab, setActiveTab] = useState<"all" | "november" | "december">("all");
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const nextExamInfo = getNextUpcomingExam(currentDateStr);

  const handleCopySchedule = () => {
    playAppleHapticChime();
    const text = [
      "📚 SEMESTER EXAM DATESHEET 2026",
      "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
      "📝 NOVEMBER EXAMS:",
      "• 16 Nov: CM (Computational Methods)",
      "• 17 Nov: DM (Discrete Mathematics)",
      "• 18 Nov: OOPs (Object-Oriented Programming)",
      "• 19 Nov: DS (Data Structures)",
      "• 20 Nov: DLCD (Digital Logic & Circuit Design)",
      "",
      "🔬 LAB PRACTICALS:",
      "• 26 Nov – 02 Dec: Practical & Lab Examinations (Entire Week)",
      "",
      "🏖️ COLLEGE HOLIDAYS:",
      "• 05 Dec onwards: College Holidays & Final Prep Leave",
      "",
      "🎓 FINAL SEMESTER EXAMS (DECEMBER):",
      "• 16 Dec: CM (Computational Methods)",
      "• 18 Dec: DM (Discrete Mathematics)",
      "• 21 Dec: DLCD (Digital Logic & Circuit Design)",
      "• 23 Dec: DS (Data Structures)",
      "• 26 Dec: OOPs (Object-Oriented Programming)",
      "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    ].join("\n");

    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadICS = () => {
    playAppleHapticChime();
    window.location.href = "/api/calendar/ics";
  };

  const filteredEvents = EXAM_SCHEDULE.filter((ev) => {
    if (activeTab === "november") return ev.date.startsWith("2026-11");
    if (activeTab === "december") return ev.date.startsWith("2026-12");
    return true;
  });

  // Put current & upcoming events first, and move old/completed events to the really bottom
  const upcomingEvents = filteredEvents.filter(
    (ev) => ev.date >= currentDateStr || Boolean(ev.endDate && ev.endDate >= currentDateStr)
  );
  const pastEvents = filteredEvents.filter(
    (ev) => ev.date < currentDateStr && (!ev.endDate || ev.endDate < currentDateStr)
  );
  const orderedEvents = [...upcomingEvents, ...pastEvents];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-sm transition-opacity"
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-xl max-h-[90vh] bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden z-10">
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/30">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-blue-600/10 dark:bg-blue-400/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Calendar className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                Exam Datesheet & Calendar
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Official Semester Timeline • Nov &amp; Dec 2026
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Urgent / Live Upcoming Exam Banner */}
          {nextExamInfo.event && (
            <div
              className={`p-4 rounded-2xl border ${
                nextExamInfo.isToday
                  ? "bg-red-50/90 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-red-950 dark:text-red-200"
                  : nextExamInfo.daysRemaining <= 1
                  ? "bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-950 dark:text-amber-200"
                  : "bg-blue-50/90 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/50 text-blue-950 dark:text-blue-200"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {nextExamInfo.isToday ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide bg-red-600 text-white animate-pulse">
                      <Flame className="w-3.5 h-3.5" /> Exam Today
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-600/10 dark:bg-blue-400/20 text-blue-700 dark:text-blue-300">
                      <Clock className="w-3.5 h-3.5" /> Next in {nextExamInfo.daysRemaining}{" "}
                      {nextExamInfo.daysRemaining === 1 ? "day (Tomorrow)" : "days"}
                    </span>
                  )}
                  <span className="text-xs font-mono font-medium text-zinc-500 dark:text-zinc-400">
                    {nextExamInfo.event.date}
                  </span>
                </div>
              </div>

              <div className="mt-2">
                <h3 className="text-sm font-bold tracking-tight">
                  {nextExamInfo.event.code} — {nextExamInfo.event.subject}
                </h3>
                <p className="text-xs opacity-90 mt-1 leading-relaxed">
                  {nextExamInfo.event.description}
                </p>
              </div>

              {nextExamInfo.event.studyTips && nextExamInfo.event.studyTips.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-black/[0.08] dark:border-white/[0.08]">
                  <p className="text-[11px] font-semibold tracking-wide uppercase opacity-75 mb-1 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> Priority Revision Tips:
                  </p>
                  <ul className="text-xs space-y-0.5 list-disc list-inside opacity-90">
                    {nextExamInfo.event.studyTips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Quick Actions (Add to Calendar, Copy) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadICS}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-all active:scale-[0.98]"
            >
              <Download className="w-4 h-4" />
              <span>Add to Apple/Google (.ics)</span>
            </button>

            <button
              type="button"
              onClick={handleCopySchedule}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold transition-all active:scale-[0.98]"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-600">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Datesheet</span>
                </>
              )}
            </button>
          </div>

          {/* Filter Tabs */}
          <div className="flex rounded-xl bg-zinc-100 dark:bg-zinc-800/80 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                activeTab === "all"
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              All Events ({EXAM_SCHEDULE.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("november")}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                activeTab === "november"
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              November (Midterm &amp; Labs)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("december")}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                activeTab === "december"
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              December (Finals)
            </button>
          </div>

          {/* Events List (Upcoming first, Post-Exam ML Timeline, Old/Past at really bottom) */}
          <div className="space-y-2.5">
            {orderedEvents.map((item, idx) => {
              const isPast = item.date < currentDateStr && (!item.endDate || item.endDate < currentDateStr);
              const isToday = item.date === currentDateStr;
              const isLabWeek = Boolean(item.endDate);
              const isFirstPast = pastEvents.length > 0 && idx === upcomingEvents.length;

              let badgeColor = "bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300";
              let typeLabel = "Exam";

              if (item.type === "midterm") {
                badgeColor = "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300";
                typeLabel = "November Midterm";
              } else if (item.type === "lab") {
                badgeColor = "bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300";
                typeLabel = item.shift ? `Lab Practical (${item.shift})` : "Lab Practical";
              } else if (item.type === "holiday") {
                badgeColor = "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300";
                typeLabel = "Holidays";
              } else if (item.type === "final") {
                badgeColor = "bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300";
                typeLabel = "Final Exam";
              }

              return (
                <React.Fragment key={item.id}>
                  {isFirstPast && (
                    <>
                      {activeTab !== "november" && (
                        <div className="p-3.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                              Post-Exam ML Timeline
                            </span>
                            <span className="text-xs font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                              2026-12-27 onwards
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                            NumPy, Pandas, Matplotlib &amp; Seaborn → AAML
                          </h4>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400">
                            Phase 1 (Days 1–15): Dec 27 – Jan 10 (NumPy &amp; Pandas Playlist) • Phase 2 (Days 16–33): Jan 11 – Jan 28 (AAML Core)
                          </p>
                        </div>
                      )}
                      <div className="pt-3 pb-1 flex items-center gap-2">
                        <div className="h-px flex-1 bg-zinc-200/80 dark:bg-zinc-800/80" />
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                          Old / Completed Timeline
                        </span>
                        <div className="h-px flex-1 bg-zinc-200/80 dark:bg-zinc-800/80" />
                      </div>
                    </>
                  )}
                <div
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isToday
                      ? "bg-blue-50/80 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800 shadow-sm ring-1 ring-blue-500/30"
                      : isPast
                      ? "bg-zinc-50/40 dark:bg-zinc-900/20 border-zinc-200/50 dark:border-zinc-800/50 opacity-60"
                      : "bg-white dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeColor}`}>
                          {typeLabel}
                        </span>

                        <span className="text-xs font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {isLabWeek ? `${item.date} to ${item.endDate}` : item.date}
                        </span>

                        {isToday && (
                          <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-600 text-white">
                            Today
                          </span>
                        )}
                        {isPast && (
                          <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500">
                            Completed
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-mono text-xs text-blue-600 dark:text-blue-400">
                          {item.code}
                        </span>
                        <span>{item.subject}</span>
                      </h4>

                      {(item.timing || item.examiner) && (
                        <div className="flex items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400 mt-1 flex-wrap">
                          {item.timing && (
                            <span className="font-medium text-purple-600 dark:text-purple-400">
                              🕒 {item.timing} {item.shift ? `(${item.shift.includes("Second") ? "Shift 2" : item.shift})` : ""}
                            </span>
                          )}
                          {item.examiner && (
                            <span>
                              👤 Examiner: {item.examiner}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className="text-xs font-bold text-zinc-400 dark:text-zinc-500">
                        {new Date(item.date + "T00:00:00").toLocaleDateString("en-US", {
                          weekday: "short"
                        })}
                      </span>
                    </div>
                  </div>

                  {item.studyTips && item.studyTips.length > 0 && !isPast && (
                    <div className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-500 flex-shrink-0" />
                      <span className="truncate">Key: {item.studyTips[0]}</span>
                    </div>
                  )}
                </div>
                </React.Fragment>
              );
            })}
          </div>

          {/* 4-Hour Reminder Notice */}
          <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-200">
              <Bell className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>4-Hour Lagging Reminders Active</span>
            </div>
            <p className="leading-relaxed">
              Every 4 hours, Web Push and background cron check your study progress. If sitting hours, CampusX ML, Rust tracks, or college study are behind schedule, you receive an instant nudge with your upcoming exam countdown!
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center justify-between">
          <span className="text-xs text-zinc-400">
            Click outside to close
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 text-xs font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
