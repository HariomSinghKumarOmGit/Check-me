import { DailyTrackingRecord, DailyScoreResult, WeekScoreSummary } from "@/types/tracker";
import {
  parseDateKey,
  formatDateKey,
  addDaysToDateStr,
  getDaysDiff,
  getTodayDateString
} from "./dateUtils";

export const EXAM_TARGET_DATE = "2026-12-16";
export const GYM_START_DATE = "2026-12-01";

export function isBeforeDec1(dateStr: string): boolean {
  return dateStr < GYM_START_DATE;
}

export function getDaysUntilExam(
  targetDateStr: string = EXAM_TARGET_DATE,
  fromDateStr?: string
): number {
  const fromStr = fromDateStr || getTodayDateString();
  const diffDays = getDaysDiff(fromStr, targetDateStr);
  return Math.max(0, diffDays);
}

export interface MoonWolfTier {
  symbol: string;
  name: string;
  description: string;
  colorClass: string;
  bgClass: string;
}

export function getMoonWolfTier(score: number): MoonWolfTier {
  if (score >= 99.5) {
    return {
      symbol: "🐺",
      name: "Wolf Face",
      description: "Apex / Peak (100% Complete)",
      colorClass: "text-amber-500",
      bgClass: "bg-amber-500/10 border-amber-500/30"
    };
  }
  if (score >= 70) {
    return {
      symbol: "🌕",
      name: "Full Moon",
      description: "High Focus (70–99%)",
      colorClass: "text-yellow-500",
      bgClass: "bg-yellow-500/10 border-yellow-500/30"
    };
  }
  if (score >= 35) {
    return {
      symbol: "🌓",
      name: "Half Moon",
      description: "In Progress (35–69%)",
      colorClass: "text-blue-500",
      bgClass: "bg-blue-500/10 border-blue-500/30"
    };
  }
  return {
    symbol: "🌑",
    name: "New Moon",
    description: "Starting / Rest (<35%)",
    colorClass: "text-zinc-400",
    bgClass: "bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700"
  };
}

export function getScoreLabel(score: number): "Needs work" | "Good" | "Fabulous" | "Peak - your absolute best" {
  if (score >= 99.5) return "Peak - your absolute best";
  if (score >= 70) return "Fabulous";
  if (score >= 50) return "Good";
  return "Needs work";
}

export function calculateDailyScore(record: DailyTrackingRecord): DailyScoreResult {
  const beforeDec1 = isBeforeDec1(record.date);

  // 1. Sitting score: min(hours / 6, 1)
  const sittingMinutes = Math.max(0, record.sittingMinutes || 0);
  const sittingRatio = Math.min(sittingMinutes / 360, 1);

  // 2. Syllabus score: both tracks (ml 50%, rust 50%)
  const mlRatio = record.mlCompleted ? 0.5 : 0;
  const rustRatio = record.rustCompleted ? 0.5 : 0;
  const syllabusRatio = mlRatio + rustRatio;

  // 3. College study: 1 hour/day target (60 min)
  let collegeRatio = 0;
  if (beforeDec1 && record.collegeSkipped) {
    // Skippable before 1 Dec without penalty
    collegeRatio = 1.0;
  } else if (record.collegeCompleted || (record.collegeMinutes || 0) >= 60) {
    collegeRatio = 1.0;
  } else {
    collegeRatio = Math.min((record.collegeMinutes || 0) / 60, 1);
  }

  // 4. Gym: active from 1 Dec only
  let gymRatio = 0;
  if (!beforeDec1) {
    gymRatio = record.gymCompleted ? 1.0 : 0;
  }

  let sittingScore = 0;
  let syllabusScore = 0;
  let collegeScore = 0;
  let gymScore = 0;

  if (beforeDec1) {
    // Gym has no weight (0%). Its share (10%) moves to College and Syllabus proportionally.
    // Original weights without gym: Sitting 40, Syllabus 40, College 10 -> Sum = 90
    // Proportional share: Sitting = 40/90 (44.44%), Syllabus = 40/90 (44.44%), College = 10/90 (11.11%)
    sittingScore = sittingRatio * (40 / 90) * 100;
    syllabusScore = syllabusRatio * (40 / 90) * 100;
    collegeScore = collegeRatio * (10 / 90) * 100;
    gymScore = 0;
  } else {
    // From 1 Dec onwards: Sitting 40%, Syllabus 40%, College 10%, Gym 10%
    sittingScore = sittingRatio * 40;
    syllabusScore = syllabusRatio * 40;
    collegeScore = collegeRatio * 10;
    gymScore = gymRatio * 10;
  }

  const rawTotal = sittingScore + syllabusScore + collegeScore + gymScore;
  const totalScore = Math.min(100, Math.max(0, Math.round(rawTotal * 10) / 10));

  return {
    date: record.date,
    sittingScore: Math.round(sittingScore * 10) / 10,
    syllabusScore: Math.round(syllabusScore * 10) / 10,
    collegeScore: Math.round(collegeScore * 10) / 10,
    gymScore: Math.round(gymScore * 10) / 10,
    totalScore,
    label: getScoreLabel(totalScore)
  };
}

export function formatMinutesToHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function calculateStreak(
  records: Record<string, DailyTrackingRecord>,
  todayDateStr: string = getTodayDateString()
): number {
  const isDayActive = (dateStr: string) => {
    const rec = records[dateStr];
    if (!rec) return false;
    const score = calculateDailyScore(rec).totalScore;
    return (
      score > 0 ||
      Boolean(rec.mlCompleted) ||
      Boolean(rec.rustCompleted) ||
      (rec.sittingMinutes || 0) > 0 ||
      Boolean(rec.collegeCompleted) ||
      Boolean(rec.gymCompleted) ||
      (rec.waterBottles || 0) > 0
    );
  };

  let streak = 0;
  const todayActive = isDayActive(todayDateStr);

  if (todayActive) {
    streak = 1;
    // Count past consecutive days
    let past = addDaysToDateStr(todayDateStr, -1);
    for (let i = 0; i < 90; i++) {
      if (isDayActive(past)) {
        streak++;
        past = addDaysToDateStr(past, -1);
      } else {
        break;
      }
    }
    // Count future consecutive days completed ahead of schedule
    let future = addDaysToDateStr(todayDateStr, 1);
    for (let i = 0; i < 90; i++) {
      if (isDayActive(future)) {
        streak++;
        future = addDaysToDateStr(future, 1);
      } else {
        break;
      }
    }
  } else {
    // If today is not yet active, check yesterday
    let past = addDaysToDateStr(todayDateStr, -1);
    for (let i = 0; i < 90; i++) {
      if (isDayActive(past)) {
        streak++;
        past = addDaysToDateStr(past, -1);
      } else {
        break;
      }
    }
    // And count any upcoming consecutive days marked active
    let future = addDaysToDateStr(todayDateStr, 1);
    for (let i = 0; i < 90; i++) {
      if (isDayActive(future)) {
        streak++;
        future = addDaysToDateStr(future, 1);
      } else {
        break;
      }
    }
  }

  return streak;
}

/**
 * Generate week-by-week calendar structure from a given startDate (default 2026-11-16)
 * covering at least 6 weeks (42 days) up to and including exam week.
 */
export function buildWeeklyHistory(
  records: Record<string, DailyTrackingRecord>,
  startDateStr: string = "2026-11-16",
  todayDateStr: string = getTodayDateString(),
  numWeeks: number = 6
): WeekScoreSummary[] {
  const result: WeekScoreSummary[] = [];

  // Parse start date, align to Monday
  const startDate = parseDateKey(startDateStr);
  const dayOfWeek = startDate.getDay(); // 0 is Sun, 1 is Mon
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(startDate);
  monday.setDate(monday.getDate() + diffToMonday);
  const mondayStr = formatDateKey(monday);

  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  for (let w = 0; w < numWeeks; w++) {
    const weekStartStr = addDaysToDateStr(mondayStr, w * 7);
    const weekEndStr = addDaysToDateStr(weekStartStr, 6);

    const weekDays = [];
    let weekScoreSum = 0;

    for (let d = 0; d < 7; d++) {
      const dateStr = addDaysToDateStr(weekStartStr, d);
      const dayDate = parseDateKey(dateStr);

      const diffDays = getDaysDiff(startDateStr, dateStr);
      const calculatedDayNum = Math.min(20, Math.max(1, diffDays + 1));

      const record = records[dateStr] || {
        date: dateStr,
        mlCompleted: false,
        mlDayNumber: calculatedDayNum,
        rustCompleted: false,
        rustDayNumber: calculatedDayNum,
        syllabusNotes: "",
        sittingMinutes: 0,
        sittingNotes: "",
        collegeMinutes: 0,
        collegeCompleted: false,
        collegeSkipped: isBeforeDec1(dateStr),
        gymCompleted: false
      };

      const daily = calculateDailyScore(record);
      weekScoreSum += daily.totalScore;

      weekDays.push({
        date: dateStr,
        dayName: dayNames[d],
        dayOfMonth: dayDate.getDate(),
        score: daily.totalScore,
        record,
        isToday: dateStr === todayDateStr
      });
    }

    const averageScore = Math.round((weekScoreSum / 7) * 10) / 10;

    result.push({
      weekNumber: w + 1,
      label: `Week ${w + 1}`,
      startDate: weekStartStr,
      endDate: weekEndStr,
      days: weekDays,
      averageScore,
      tierLabel: getScoreLabel(averageScore)
    });
  }

  return result;
}
