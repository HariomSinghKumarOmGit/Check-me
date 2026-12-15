"use client";

import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  Check,
  Plus,
  Trash2,
  BookOpen,
  Moon,
  Sun,
  ExternalLink,
  X,
  GripVertical,
  ArrowUpDown,
  RotateCcw,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Star
} from "lucide-react";
import confetti from "canvas-confetti";
import { DailyTrackingRecord, CustomMilestoneItem, ActiveSleepSession, ScheduledPriority } from "@/types/tracker";
import { getMLPlanForDay, getRustPlanForDay, NUMPY_PANDAS_DAYS, isMLActiveOnDate, isPostExamDate } from "@/data/syllabus";
import { getExamSubjectUnits } from "@/data/collegeStudyPlan";
import { formatMinutesToHours, getDaysUntilExam, calculateDailyScore } from "@/lib/scoring";
import { playAppleHapticChime, playReorderTick } from "@/lib/notifications";
import { calculateDayHalves, formatDurationHM, formatTimeAMPM } from "@/lib/sleepSchedule";
import {
  formatNiceDate,
  getDayOfWeekName,
  getTodayDateString,
  parseDateKey
} from "@/lib/dateUtils";
import { getNextUpcomingExam, getExamEventOnDate } from "@/data/examSchedule";

interface MilestonesCardProps {
  record: DailyTrackingRecord;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  defaultTaskOrder?: string[];
  onUpdateDefaultTaskOrder?: (order: string[] | undefined) => void;
  onMoveCustomTaskToToday?: (taskId: string, fromDate?: string) => void;
  pastUnfinishedTasks?: { date: string; item: CustomMilestoneItem }[];
  examDate?: string;
  examReminderTitle?: string;
  isSaving?: boolean;
  todayDateStr?: string;
  onGoToPrevDay?: () => void;
  onGoToNextDay?: () => void;
  onGoToToday?: () => void;
  onOpenDatesheet?: () => void;
  onOpenSleepTracker?: () => void;
  isSleeping?: boolean;
  activeSleep?: ActiveSleepSession | null;
  onStartSleep?: () => void;
  onStopSleepAndStartDay?: () => void;
  onCancelActiveSleep?: () => void;
  onDeleteSleepRecord?: (dateStr: string) => void;
  scheduledPriorities?: ScheduledPriority[];
}

export const MilestonesCard: React.FC<MilestonesCardProps> = ({
  record,
  onUpdateRecord,
  defaultTaskOrder,
  onUpdateDefaultTaskOrder,
  onMoveCustomTaskToToday,
  pastUnfinishedTasks = [],
  scheduledPriorities = [],
  examDate = "2026-12-16",
  examReminderTitle = "Prepare for DSA midterm",
  isSaving = false,
  todayDateStr,
  onOpenSleepTracker,
  isSleeping = false,
  activeSleep,
  onStartSleep,
  onStopSleepAndStartDay,
  onCancelActiveSleep,
  onDeleteSleepRecord
}) => {
  const currentMLDay = record.mlDayNumber || 1;
  const currentRustDay = record.rustDayNumber || 1;
  const isPostExam = isPostExamDate(record.date);
  const isMLScheduled = isMLActiveOnDate(record.date);
  const mlPlan = getMLPlanForDay(currentMLDay);
  const rustPlan = getRustPlanForDay(currentRustDay);

  const today = todayDateStr || getTodayDateString();
  const isToday = record.date === today;
  const isPastDay = record.date < today;

  const daysUntilExam = getDaysUntilExam(examDate, record.date);
  const examToday = getExamEventOnDate(record.date);
  const nextExam = getNextUpcomingExam(record.date);
  const waterBottles = record.waterBottles ?? 0;

  const [showMLDetails, setShowMLDetails] = useState(false);
  const [showRustDetails, setShowRustDetails] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [showInactiveHalf, setShowInactiveHalf] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [elapsedSleepSeconds, setElapsedSleepSeconds] = useState(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [liveOrder, setLiveOrder] = useState<string[] | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const prevRectsRef = useRef<Record<string, DOMRect>>({});
  const liveOrderRef = useRef<string[] | null>(null);
  liveOrderRef.current = liveOrder;

  // Live elapsed timer while sleeping
  useEffect(() => {
    if (!isSleeping || !activeSleep?.startedAt) {
      setElapsedSleepSeconds(0);
      return;
    }
    const updateElapsed = () => {
      const start = new Date(activeSleep.startedAt).getTime();
      setElapsedSleepSeconds(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    };
    updateElapsed();
    const id = setInterval(updateElapsed, 30000);
    return () => clearInterval(id);
  }, [isSleeping, activeSleep?.startedAt]);

  const triggerConfetti = () => {
    confetti({
      particleCount: 40,
      spread: 55,
      origin: { y: 0.7 },
      colors: ["#3b82f6", "#10b981", "#f59e0b", "#6366f1"]
    });
  };

  const toggleML = () => {
    playAppleHapticChime();
    const next = !record.mlCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({ mlCompleted: next });
  };

  const toggleRust = () => {
    playAppleHapticChime();
    const next = !record.rustCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({ rustCompleted: next });
  };

  const toggleCollege = () => {
    playAppleHapticChime();
    const next = !record.collegeCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({
      collegeCompleted: next,
      collegeMinutes: next ? Math.max(60, record.collegeMinutes || 0) : 0,
      collegeSkipped: false,
      ...(!isPostExam ? { examUnitsCompleted: next ? [1, 2, 3, 4] : [] } : {})
    });
  };

  const completedUnits = record.examUnitsCompleted || [];
  const toggleExamUnit = (unitNum: number) => {
    playAppleHapticChime();
    const exists = completedUnits.includes(unitNum);
    const nextUnits = exists
      ? completedUnits.filter((u) => u !== unitNum)
      : [...completedUnits, unitNum].sort((a, b) => a - b);
    const allDone = nextUnits.length >= 4;
    if (allDone) triggerConfetti();
    onUpdateRecord({
      examUnitsCompleted: nextUnits,
      collegeCompleted: allDone,
      collegeMinutes: allDone ? Math.max(60, record.collegeMinutes || 0) : nextUnits.length * 15
    });
  };

  const toggleGym = () => {
    playAppleHapticChime();
    const next = !record.gymCompleted;
    if (next) triggerConfetti();
    onUpdateRecord({ gymCompleted: next });
  };

  const setWaterLevel = (level: number) => {
    playAppleHapticChime();
    const next = waterBottles === level ? level - 1 : level;
    if (next === 4) triggerConfetti();
    onUpdateRecord({ waterBottles: next });
  };

  const sittingMinutes = record.sittingMinutes || 0;
  const isSittingDone = Boolean(record.sittingCompleted || sittingMinutes >= 240);

  const toggleSitting = () => {
    playAppleHapticChime();
    const next = !isSittingDone;
    if (next) triggerConfetti();
    onUpdateRecord({
      sittingCompleted: next,
      sittingMinutes: next ? Math.max(240, sittingMinutes) : 0
    });
  };

  const addSittingMinutes = (mins: number) => {
    playAppleHapticChime();
    const next = Math.max(0, sittingMinutes + mins);
    const nextDone = next >= 240;
    if (nextDone && !isSittingDone) triggerConfetti();
    onUpdateRecord({
      sittingMinutes: next,
      sittingCompleted: nextDone
    });
  };

  const toggleExamCheck = () => {
    playAppleHapticChime();
    const currentNotes = record.sittingNotes || "";
    const isDone = currentNotes.includes("Exam revision complete");
    const updated = isDone
      ? currentNotes.replace("Exam revision complete\n", "").replace("Exam revision complete", "")
      : (currentNotes ? `${currentNotes}\nExam revision complete` : "Exam revision complete");
    onUpdateRecord({ sittingNotes: updated });
  };

  const isExamTaskChecked = Boolean(record.sittingNotes && record.sittingNotes.includes("Exam revision complete"));

  const handleToggleCustom = (id: string) => {
    playAppleHapticChime();
    const list = (record.customMilestones || []).map((item) =>
      item.id === id ? { ...item, completed: !item.completed } : item
    );
    onUpdateRecord({ customMilestones: list });
  };

  const handleDeleteCustom = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const list = (record.customMilestones || []).filter((item) => item.id !== id);
    const nextOrder = record.taskOrder
      ? record.taskOrder.filter((key) => key !== `custom:${id}`)
      : undefined;
    onUpdateRecord({
      customMilestones: list,
      ...(nextOrder ? { taskOrder: nextOrder } : {})
    });
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const newItem: CustomMilestoneItem = {
      id: Date.now().toString(),
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || undefined,
      completed: false
    };
    const nextOrder = record.taskOrder
      ? [...record.taskOrder, `custom:${newItem.id}`]
      : undefined;
    onUpdateRecord({
      customMilestones: [...(record.customMilestones || []), newItem],
      ...(nextOrder ? { taskOrder: nextOrder } : {})
    });
    setNewTitle("");
    setNewSubtitle("");
    setShowAddForm(false);
  };

  const dailyScore = calculateDailyScore(record);

  // Celebrate crossing 70% (Fabulous) or 100% (Peak) once per date
  const celebratedTierRef = useRef<{ date: string; tier: number }>({
    date: record.date,
    tier: dailyScore.totalScore >= 100 ? 100 : dailyScore.totalScore >= 70 ? 70 : 0
  });
  useEffect(() => {
    if (celebratedTierRef.current.date !== record.date) {
      celebratedTierRef.current = {
        date: record.date,
        tier: dailyScore.totalScore >= 100 ? 100 : dailyScore.totalScore >= 70 ? 70 : 0
      };
      return;
    }
    const currentTier = dailyScore.totalScore >= 100 ? 100 : dailyScore.totalScore >= 70 ? 70 : 0;
    if (currentTier > celebratedTierRef.current.tier) {
      celebratedTierRef.current.tier = currentTier;
      triggerConfetti();
    }
  }, [record.date, dailyScore.totalScore]);

  // Evening points-to-next-tier nudge (after 8:30 PM local time on Today)
  const nowDate = new Date();
  const isEveningNudgeTime = isToday && (nowDate.getHours() > 20 || (nowDate.getHours() === 20 && nowDate.getMinutes() >= 30));
  let eveningNudge: string | null = null;
  if (isEveningNudgeTime && dailyScore.totalScore < 100) {
    if (dailyScore.totalScore < 70) {
      const needed = Math.round((70 - dailyScore.totalScore) * 10) / 10;
      eveningNudge = `${needed} pts away from Fabulous (70%)`;
    } else {
      const needed = Math.round((100 - dailyScore.totalScore) * 10) / 10;
      eveningNudge = `${needed} pts away from Peak (100%)`;
    }
  }

  const hasSleepData = Boolean(
    (record.sleepDurationMinutes && record.sleepDurationMinutes > 0) || record.sleepEndTime
  );
  const dayHalves = hasSleepData
    ? calculateDayHalves(record.sleepStartTime, record.sleepEndTime, record.date)
    : null;

  const sleepStartedStr = activeSleep?.startedAt
    ? formatTimeAMPM(new Date(activeSleep.startedAt))
    : "";

  const formatElapsedShort = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const mlDurationText = mlPlan ? formatMinutesToHours(mlPlan.minutes) : "2h 45m";
  const mlVideosText = mlPlan
    ? (mlPlan.phase === "foundation"
        ? `${mlPlan.badge || "Foundation"} • Day ${currentMLDay} of ${NUMPY_PANDAS_DAYS}`
        : `AAML • Video ${mlPlan.startVid}-${mlPlan.endVid}`)
    : `Day ${currentMLDay}`;
  const mlHeaderTitle = mlPlan
    ? (mlPlan.phase === "foundation" ? mlPlan.title : `Machine Learning: ${mlPlan.title}`)
    : `Machine Learning (${mlVideosText})`;
  const rustTitleText = rustPlan ? `Rust Systems (Day ${currentRustDay})` : "Rust Systems Practice";
  const rustSubtitleText = rustPlan ? rustPlan.summary : "Ownership, borrowing & systems programming";

  const formattedDate = (() => {
    try {
      const d = parseDateKey(record.date);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    } catch {
      return formatNiceDate(record.date);
    }
  })();

  const activeExamForUnits = examToday || nextExam.event;
  const examSubjectData = getExamSubjectUnits(activeExamForUnits?.code);
  const isAllUnitsDone = Boolean(record.collegeCompleted || completedUnits.length >= 4);

  const customIds = (record.customMilestones || []).map((item) => `custom:${item.id}`);
  const defaultActiveIds = !isPostExam
    ? ["exam-units", "water", ...customIds]
    : [
        ...(isMLScheduled ? ["ml"] : []),
        "rust",
        "sitting",
        "college",
        "gym",
        "water",
        ...(examToday || nextExam.event ? ["post-exam-reminder"] : []),
        ...customIds
      ];

  const effectiveSavedOrder =
    record.taskOrder && record.taskOrder.length > 0
      ? record.taskOrder
      : defaultTaskOrder || [];
  const savedValidOrder = effectiveSavedOrder.filter((id) => defaultActiveIds.includes(id));
  const orderedTaskIds = [
    ...savedValidOrder,
    ...defaultActiveIds.filter((id) => !savedValidOrder.includes(id))
  ];
  const displayedTaskIds = liveOrder || orderedTaskIds;
  const displayedOrderKey = displayedTaskIds.join(",");

  const isTaskCompleted = (id: string): boolean => {
    if (id === "exam-units") return isAllUnitsDone;
    if (id === "ml") return Boolean(record.mlCompleted);
    if (id === "rust") return Boolean(record.rustCompleted);
    if (id === "sitting") return isSittingDone;
    if (id === "college") return Boolean(record.collegeCompleted);
    if (id === "gym") return Boolean(record.gymCompleted);
    if (id === "water") return waterBottles >= 4;
    if (id === "post-exam-reminder") return isExamTaskChecked;
    if (id.startsWith("custom:")) {
      const customId = id.slice("custom:".length);
      return Boolean((record.customMilestones || []).find((m) => m.id === customId)?.completed);
    }
    return false;
  };

  const hasCustomOrder =
    orderedTaskIds.length > 1 &&
    orderedTaskIds.some((id, idx) => defaultActiveIds[idx] !== id);

  const handleSortUncheckedFirst = () => {
    const unchecked = orderedTaskIds.filter((id) => !isTaskCompleted(id));
    const checked = orderedTaskIds.filter((id) => isTaskCompleted(id));
    const sorted = [...unchecked, ...checked];
    onUpdateRecord({ taskOrder: sorted });
  };

  const handleResetOrder = () => {
    onUpdateRecord({ taskOrder: undefined });
    onUpdateDefaultTaskOrder?.(undefined);
  };

  // FLIP layout animation when todo cards reorder
  useLayoutEffect(() => {
    const nextRects: Record<string, DOMRect> = {};
    for (const id of displayedTaskIds) {
      const el = itemRefs.current[id];
      if (!el) continue;
      const newRect = el.getBoundingClientRect();
      nextRects[id] = newRect;

      const prevRect = prevRectsRef.current[id];
      if (prevRect && id !== draggingId) {
        const deltaY = prevRect.top - newRect.top;
        if (Math.abs(deltaY) > 1) {
          el.style.transition = "none";
          el.style.transform = `translateY(${deltaY}px)`;
          void el.offsetHeight;
          el.style.transition = "transform 220ms cubic-bezier(0.2, 0, 0, 1)";
          el.style.transform = "translateY(0)";
        }
      }
    }
    prevRectsRef.current = nextRects;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayedOrderKey, draggingId]);

  useEffect(() => {
    if (!draggingId) return;

    const handlePointerMove = (ev: PointerEvent) => {
      setLiveOrder((prev) => {
        if (!prev) return prev;
        const dragIdx = prev.indexOf(draggingId);
        if (dragIdx === -1) return prev;

        let targetIdx = dragIdx;
        for (let i = 0; i < prev.length; i++) {
          if (i === dragIdx) continue;
          const el = itemRefs.current[prev[i]];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          if (i < dragIdx && ev.clientY < midY) {
            targetIdx = i;
            break;
          }
          if (i > dragIdx && ev.clientY > midY) {
            targetIdx = i;
          }
        }

        if (targetIdx === dragIdx) return prev;
        playReorderTick("swap");
        const next = [...prev];
        next.splice(dragIdx, 1);
        next.splice(targetIdx, 0, draggingId);
        return next;
      });
    };

    const finishDrag = () => {
      const finalOrder = liveOrderRef.current;
      setDraggingId(null);
      setLiveOrder(null);
      if (finalOrder && finalOrder.length > 0) {
        playReorderTick("drop");
        onUpdateRecord({ taskOrder: finalOrder });
        onUpdateDefaultTaskOrder?.(finalOrder);
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [draggingId, onUpdateRecord, onUpdateDefaultTaskOrder]);

  const handleDragPointerDown = (id: string, e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setDraggingId(id);
    setLiveOrder(orderedTaskIds);
  };

  const renderDragHandle = (id: string) => (
    <span
      role="button"
      tabIndex={-1}
      aria-label="Drag to reorder"
      title="Drag to reorder"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => handleDragPointerDown(id, e)}
      style={{ touchAction: "none" }}
      className="p-1 -ml-1.5 rounded-md text-zinc-300 dark:text-zinc-600 hover:text-zinc-500 dark:hover:text-zinc-400 cursor-grab active:cursor-grabbing flex-shrink-0 select-none transition-colors"
    >
      <GripVertical className="w-4 h-4" />
    </span>
  );

  const mlCardElement = (
    <div
      className={`w-full rounded-2xl transition-all border ${
        record.mlCompleted
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
      }`}
    >
      <div
        onClick={toggleML}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleML(); }}
        className="p-3.5 flex items-center justify-between cursor-pointer gap-2"
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {renderDragHandle("ml")}
          <div
            className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
              record.mlCompleted
                ? "bg-[#1e3a8a] text-white"
                : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
            }`}
          >
            {record.mlCompleted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className={`text-sm font-semibold tracking-tight break-words ${
              record.mlCompleted ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
            }`}>
              {mlHeaderTitle}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {mlDurationText}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {mlPlan?.videoUrl && (
            <a
              href={mlPlan.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold"
            >
              <span>Watch</span>
            </a>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowMLDetails(!showMLDetails);
            }}
            className="px-2 py-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg"
          >
            {showMLDetails ? "Hide" : "Topics"}
          </button>
        </div>
      </div>

      {mlPlan && showMLDetails && (
        <div className="px-4 pb-3 pt-2 text-xs border-t border-zinc-200/40 dark:border-zinc-800/40 space-y-1.5 text-zinc-600 dark:text-zinc-300">
          <div className="flex items-start gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
            <span className="break-words">{mlPlan.topics}</span>
          </div>
          {mlPlan.videoUrl && (
            <a
              href={mlPlan.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 hover:underline font-medium text-[11px]"
            >
              <ExternalLink className="w-3 h-3" />
              <span>{mlPlan.title}</span>
            </a>
          )}
        </div>
      )}
    </div>
  );

  const rustCardElement = (
    <div
      className={`w-full rounded-2xl transition-all border ${
        record.rustCompleted
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
      }`}
    >
      <div
        onClick={toggleRust}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleRust(); }}
        className="p-3.5 flex items-center justify-between cursor-pointer gap-2"
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {renderDragHandle("rust")}
          <div
            className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
              record.rustCompleted
                ? "bg-[#1e3a8a] text-white"
                : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
            }`}
          >
            {record.rustCompleted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className={`text-sm font-semibold tracking-tight break-words ${
              record.rustCompleted ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
            }`}>
              {rustTitleText}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 break-words">
              {rustSubtitleText}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowRustDetails(!showRustDetails);
          }}
          className="px-2 py-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg flex-shrink-0"
        >
          {showRustDetails ? "Hide" : "Lessons"}
        </button>
      </div>

      {rustPlan && showRustDetails && (
        <div className="px-4 pb-3 pt-2 text-xs border-t border-zinc-200/40 dark:border-zinc-800/40 text-zinc-600 dark:text-zinc-300 space-y-1">
          {rustPlan.lessons.map((lesson) => (
            <div key={lesson.id} className="flex items-start gap-1.5">
              <span className="font-mono text-[11px] text-zinc-400 flex-shrink-0 mt-0.5">
                [{lesson.timeRange}]
              </span>
              <span className="break-words">
                <strong className="font-semibold text-zinc-800 dark:text-zinc-200">{lesson.title}:</strong> {lesson.description}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const sittingCardElement = (
    <div
      className={`w-full rounded-2xl transition-all border ${
        isSittingDone
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
      }`}
    >
      <div
        onClick={toggleSitting}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleSitting(); }}
        className="p-3.5 flex items-center justify-between cursor-pointer gap-2"
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {renderDragHandle("sitting")}
          <div
            className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
              isSittingDone
                ? "bg-[#1e3a8a] text-white"
                : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
            }`}
          >
            {isSittingDone && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className={`text-sm font-semibold tracking-tight break-words ${
              isSittingDone ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
            }`}>
              Sit Empty 4-6 Hours
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {formatMinutesToHours(sittingMinutes)} / 4h
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => addSittingMinutes(30)}
            className="px-2 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700"
          >
            +30m
          </button>
          <button
            type="button"
            onClick={() => addSittingMinutes(60)}
            className="px-2 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700"
          >
            +1h
          </button>
        </div>
      </div>
    </div>
  );

  const gymCardElement = (
    <div
      onClick={toggleGym}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleGym(); }}
      className={`w-full p-3.5 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer gap-2 border ${
        record.gymCompleted
          ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
          : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {renderDragHandle("gym")}
        <div
          className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
            record.gymCompleted
              ? "bg-[#1e3a8a] text-white"
              : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
          }`}
        >
          {record.gymCompleted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={`text-sm font-semibold tracking-tight break-words ${
            record.gymCompleted ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
          }`}>
            Gym Workout
          </h3>
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-white dark:bg-[#121214] rounded-3xl p-5 sm:p-6 shadow-sm border border-zinc-200/80 dark:border-zinc-800/80 space-y-5 transition-colors">
      {/* Header: Day + Date + Compact Progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {getDayOfWeekName(record.date) || "Today"}
            </h2>
            <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
              {formattedDate}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-20 h-2 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  dailyScore.totalScore >= 100
                    ? "bg-emerald-500"
                    : dailyScore.totalScore >= 70
                    ? "bg-blue-600"
                    : dailyScore.totalScore > 0
                    ? "bg-amber-500"
                    : "bg-transparent"
                }`}
                style={{ width: `${Math.min(100, dailyScore.totalScore)}%` }}
              />
            </div>
            <span className="font-mono text-xs font-bold text-zinc-700 dark:text-zinc-300 tabular-nums">
              {dailyScore.totalScore}%
            </span>
          </div>
        </div>

        {eveningNudge && !record.dismissedEveningNudge && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 text-[11px] font-medium text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
            <span className="truncate">🌙 {eveningNudge}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[10px] opacity-80">{dailyScore.label}</span>
              <button
                type="button"
                onClick={() => onUpdateRecord({ dismissedEveningNudge: true })}
                title="Dismiss reminder"
                aria-label="Dismiss points reminder"
                className="p-0.5 rounded-md text-amber-700/70 dark:text-amber-300/70 hover:text-amber-950 dark:hover:text-amber-100 hover:bg-amber-200/50 dark:hover:bg-amber-900/40 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pinned Scheduled Priorities for this date (Read-only; managed in Settings) */}
      {(() => {
        const activePriorities = scheduledPriorities.filter(
          (p) => p.enabled && p.startDate <= record.date && record.date <= p.endDate
        );
        if (activePriorities.length === 0) return null;
        return (
          <div className="space-y-1.5">
            {activePriorities.map((p) => (
              <div
                key={p.id}
                className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-50/90 to-yellow-50/70 dark:from-amber-950/35 dark:to-yellow-950/20 border border-amber-200/80 dark:border-amber-800/50 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                  <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {p.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono text-amber-800/80 dark:text-amber-300/80">
                  <span>
                    {p.startDate === p.endDate
                      ? formatNiceDate(p.startDate)
                      : `${formatNiceDate(p.startDate)} – ${formatNiceDate(p.endDate)}`}
                  </span>
                  {p.timerTimeHHMM && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/50 font-semibold">
                      ⏰ {p.timerTimeHHMM}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Today's Checklist (Only active items for this date, drag-and-drop reorderable; unchecked first by default) */}
      <div className={`space-y-2.5 ${draggingId ? "select-none" : ""}`}>
        {(() => {
          const taskElements: Record<string, React.ReactNode> = {};

          if (!isPostExam) {
            taskElements["exam-units"] = (
              <div
                className={`w-full rounded-2xl transition-all border ${
                  isAllUnitsDone
                    ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                    : examToday
                    ? "bg-red-50/40 dark:bg-red-950/15 border-red-200/80 dark:border-red-900/50"
                    : "bg-zinc-50/50 dark:bg-zinc-900/30 border-zinc-200/70 dark:border-zinc-800/70"
                }`}
              >
                <div
                  onClick={toggleCollege}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleCollege(); }}
                  className="p-3.5 flex items-center justify-between cursor-pointer gap-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {renderDragHandle("exam-units")}
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                        isAllUnitsDone
                          ? "bg-[#1e3a8a] text-white"
                          : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                      }`}
                    >
                      {isAllUnitsDone && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                          {activeExamForUnits
                            ? `${activeExamForUnits.code} — ${examSubjectData.name}`
                            : "College Exam Prep"}
                        </h3>
                        {examToday ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white uppercase">
                            Today
                          </span>
                        ) : activeExamForUnits ? (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                            {nextExam.daysRemaining === 1 ? "Tomorrow" : `in ${nextExam.daysRemaining}d`}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {completedUnits.length}/4 Units
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-3.5 pb-3.5 pt-2 border-t border-zinc-200/50 dark:border-zinc-800/50 space-y-1.5">
                  {examSubjectData.units.map((u) => {
                    const isUnitDone = record.collegeCompleted || completedUnits.includes(u.unit);
                    return (
                      <div
                        key={u.unit}
                        onClick={() => toggleExamUnit(u.unit)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleExamUnit(u.unit); }}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                          isUnitDone
                            ? "bg-blue-50/70 dark:bg-blue-950/40 border-blue-200/80 dark:border-blue-800/60"
                            : "bg-white/80 dark:bg-zinc-900/50 border-zinc-200/70 dark:border-zinc-800/70 hover:border-zinc-300 dark:hover:border-zinc-700"
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                            isUnitDone
                              ? "bg-blue-600 text-white"
                              : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                          }`}
                        >
                          {isUnitDone && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className={`text-xs font-semibold block ${
                            isUnitDone ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
                          }`}>
                            Unit {u.unit}: {u.title}
                          </span>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 break-words">
                            {u.topics}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          } else {
            if (isMLScheduled) taskElements["ml"] = mlCardElement;
            taskElements["rust"] = rustCardElement;
            taskElements["sitting"] = sittingCardElement;
            taskElements["college"] = (
              <div
                onClick={toggleCollege}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleCollege(); }}
                className={`w-full p-3.5 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer gap-2 border ${
                  record.collegeCompleted
                    ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                    : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {renderDragHandle("college")}
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                      record.collegeCompleted
                        ? "bg-[#1e3a8a] text-white"
                        : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                    }`}
                  >
                    {record.collegeCompleted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className={`text-sm font-semibold tracking-tight break-words ${
                      record.collegeCompleted ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
                    }`}>
                      College Studies (1h)
                    </h3>
                  </div>
                </div>
              </div>
            );
            taskElements["gym"] = gymCardElement;
          }

          taskElements["water"] = (
            <div
              className={`w-full p-3.5 rounded-2xl flex items-center justify-between text-left transition-all gap-2 border ${
                waterBottles >= 4
                  ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                  : "bg-zinc-50/50 dark:bg-zinc-900/30 border-zinc-200/70 dark:border-zinc-800/70"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {renderDragHandle("water")}
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 transition-colors ${
                    waterBottles >= 4
                      ? "bg-[#1e3a8a] text-white"
                      : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                  }`}
                >
                  {waterBottles >= 4 && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                </div>
                <h3 className={`text-sm font-semibold tracking-tight ${
                  waterBottles >= 4 ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
                }`}>
                  Drink Water (2L)
                </h3>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0" role="group" aria-label="Water bottles">
                {[1, 2, 3, 4].map((level) => {
                  const filled = waterBottles >= level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setWaterLevel(level)}
                      aria-label={`Set water to ${level} of 4 bottles`}
                      className={`w-7 h-7 rounded-lg text-[11px] font-mono font-bold transition-all active:scale-95 ${
                        filled
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-300/70 dark:hover:bg-zinc-700"
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>
          );

          if (isPostExam && (examToday || nextExam.event)) {
            taskElements["post-exam-reminder"] = (
              <div
                onClick={toggleExamCheck}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleExamCheck(); }}
                className={`w-full p-3.5 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer gap-2 border ${
                  isExamTaskChecked
                    ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                    : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {renderDragHandle("post-exam-reminder")}
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                      isExamTaskChecked
                        ? "bg-[#1e3a8a] text-white"
                        : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                    }`}
                  >
                    {isExamTaskChecked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 break-words">
                      {examToday
                        ? `${examToday.code} (${examToday.subject})`
                        : nextExam.event
                        ? `Next: ${nextExam.event.code} (${nextExam.daysRemaining === 1 ? "Tomorrow" : `in ${nextExam.daysRemaining}d`})`
                        : `Exam in ${daysUntilExam} Days`}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 break-words">
                      {examToday ? examToday.description : nextExam.event ? nextExam.event.description : examReminderTitle}
                    </p>
                  </div>
                </div>
              </div>
            );
          }

          (record.customMilestones || []).forEach((item) => {
            const customKey = `custom:${item.id}`;
            taskElements[customKey] = (
              <div
                onClick={() => handleToggleCustom(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleToggleCustom(item.id); }}
                className={`w-full p-3.5 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group gap-2 border ${
                  item.completed
                    ? "bg-[#eff6ff] dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-900/60 shadow-sm"
                    : "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800/70"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {renderDragHandle(customKey)}
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                      item.completed
                        ? "bg-[#1e3a8a] text-white"
                        : "border-2 border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                    }`}
                  >
                    {item.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className={`text-sm font-semibold tracking-tight break-words ${
                      item.completed ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
                    }`}>
                      {item.title}
                    </h3>
                    {item.subtitle && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 break-words">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  {isPastDay && !item.completed && onMoveCustomTaskToToday && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playReorderTick("drop");
                        onMoveCustomTaskToToday(item.id);
                      }}
                      title="Move to today"
                      aria-label="Move task to today"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/70 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                    >
                      <span>Today</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleDeleteCustom(item.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-zinc-400 hover:text-red-500 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          });

          const isTaskDone = (taskId: string): boolean => {
            if (taskId === "exam-units") return isAllUnitsDone;
            if (taskId === "ml") return Boolean(record.mlCompleted);
            if (taskId === "rust") return Boolean(record.rustCompleted);
            if (taskId === "sitting") return isSittingDone;
            if (taskId === "college") return Boolean(record.collegeCompleted);
            if (taskId === "gym") return Boolean(record.gymCompleted);
            if (taskId === "water") return waterBottles >= 4;
            if (taskId === "post-exam-reminder") return Boolean(isExamTaskChecked);
            if (taskId.startsWith("custom:")) {
              const cid = taskId.slice("custom:".length);
              return Boolean((record.customMilestones || []).find((m) => m.id === cid)?.completed);
            }
            return false;
          };

          const validTaskIds = displayedTaskIds.filter((id) => Boolean(taskElements[id]));
          const activeTaskIds = validTaskIds.filter((id) => !isTaskDone(id) || draggingId === id);
          const completedTaskIds = validTaskIds.filter((id) => isTaskDone(id) && draggingId !== id);

          const renderTaskRow = (taskId: string) => {
            const node = taskElements[taskId];
            if (!node) return null;
            const isDraggingThis = draggingId === taskId;
            return (
              <div
                key={taskId}
                ref={(el) => {
                  itemRefs.current[taskId] = el;
                }}
                className={`transition-transform duration-150 ${
                  isDraggingThis
                    ? "relative z-20 scale-[1.015] shadow-lg rounded-2xl ring-2 ring-blue-500/40 opacity-95"
                    : ""
                }`}
              >
                {node}
              </div>
            );
          };

          return (
            <>
              {activeTaskIds.map(renderTaskRow)}
              {completedTaskIds.length > 0 && (
                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowCompleted((v) => !v)}
                    className="w-full py-1.5 px-3 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/60 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{completedTaskIds.length} completed</span>
                    </span>
                    {showCompleted ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {showCompleted && (
                    <div className="space-y-2 opacity-85">
                      {completedTaskIds.map(renderTaskRow)}
                    </div>
                  )}
                </div>
              )}
            </>
          );
        })()}
      </div>

      {/* Unfinished custom tasks from past days (shown on Today's home page so you can pull them in manually) */}
      {isToday && pastUnfinishedTasks.length > 0 && onMoveCustomTaskToToday && (
        <div className="p-3 rounded-2xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Unfinished from past days ({pastUnfinishedTasks.length})
            </span>
          </div>
          <div className="space-y-1.5">
            {pastUnfinishedTasks.map(({ date: pastDate, item }) => (
              <div
                key={`${pastDate}:${item.id}`}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/80 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800/70"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {item.title}
                  </p>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    From {formatNiceDate(pastDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playReorderTick("drop");
                    onMoveCustomTaskToToday(item.id, pastDate);
                  }}
                  title="Move to today"
                  aria-label={`Move ${item.title} to today`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/70 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors flex-shrink-0"
                >
                  <span>Today</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Custom Task */}
      {showAddForm ? (
        <form onSubmit={handleAddCustom} className="p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2 bg-zinc-50/60 dark:bg-zinc-900/40">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Task title..."
            className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            autoFocus
          />
          <input
            type="text"
            value={newSubtitle}
            onChange={(e) => setNewSubtitle(e.target.value)}
            placeholder="Note (optional)"
            className="w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs px-3 py-1 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-xs px-3.5 py-1.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700"
            >
              Add
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="w-full py-2 border border-dashed border-zinc-300 dark:border-zinc-700/80 rounded-2xl text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:border-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Task</span>
        </button>
      )}

      {/* 1st & 2nd Half Logs (Hide inactive half on Today unless expanded) */}
      {(() => {
        const effectiveHalves =
          dayHalves || calculateDayHalves(record.sleepStartTime, record.sleepEndTime, record.date);
        const isSecondHalfActive = isToday ? effectiveHalves.isPastHalfTime : false;
        const showFirstHalf = !isToday || !isSecondHalfActive || showInactiveHalf;
        const showSecondHalf = !isToday || isSecondHalfActive || showInactiveHalf;

        return (
          <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            {isToday && (
              <button
                type="button"
                onClick={() => setShowInactiveHalf((v) => !v)}
                className="w-full py-1 px-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 flex items-center justify-between transition-colors"
              >
                <span>
                  {showInactiveHalf
                    ? `Hide ${isSecondHalfActive ? "1st Half" : "2nd Half"}`
                    : `Show ${isSecondHalfActive ? "1st Half" : "2nd Half"} Log`}
                </span>
                {showInactiveHalf ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            {/* 1st Half Log */}
            {showFirstHalf && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <span>1st Half Log</span>
                    {dayHalves && (
                      <span className="font-mono font-normal text-[11px] text-zinc-400 dark:text-zinc-500">
                        · {dayHalves.firstHalfWindow}
                      </span>
                    )}
                    {isToday && !effectiveHalves.isPastHalfTime && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                        Now
                      </span>
                    )}
                  </label>
                  {(record.firstHalfLog || record.syllabusNotes) && (
                    <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                  )}
                </div>
                <textarea
                  rows={2}
                  value={record.firstHalfLog || record.syllabusNotes || ""}
                  onChange={(e) => onUpdateRecord({
                    firstHalfLog: e.target.value,
                    syllabusNotes: e.target.value
                  })}
                  placeholder="What did you do in the 1st half..."
                  className="w-full text-xs rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
                />
              </div>
            )}

            {/* 2nd Half Log */}
            {showSecondHalf && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <span>2nd Half Log</span>
                    {dayHalves && (
                      <span className="font-mono font-normal text-[11px] text-zinc-400 dark:text-zinc-500">
                        · {dayHalves.secondHalfWindow}
                      </span>
                    )}
                    {isToday && effectiveHalves.isPastHalfTime && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                        Now
                      </span>
                    )}
                  </label>
                  {(record.secondHalfLog || record.sittingNotes) && (
                    <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                  )}
                </div>
                <textarea
                  rows={2}
                  value={record.secondHalfLog || record.sittingNotes || ""}
                  onChange={(e) => onUpdateRecord({
                    secondHalfLog: e.target.value,
                    sittingNotes: e.target.value
                  })}
                  placeholder="What did you do in the 2nd half..."
                  className="w-full text-xs rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 px-3 py-2 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-colors"
                />
              </div>
            )}
          </div>
        );
      })()}

      {isSaving && (
        <div className="flex items-center justify-end gap-1.5 text-[11px] text-zinc-400">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
          <span>Syncing...</span>
        </div>
      )}
    </div>
  );
};
