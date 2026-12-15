import { DailyTrackingRecord, DailyScoreResult, WeekScoreSummary } from "@/types/tracker";
import { getMLDayForDate, getRustDayForDate, isPostExamDate } from "@/data/syllabus";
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

export function getScoreLabel(score: number): "Needs work" | "Good" | "Fabulous" | "Peak - your absolute best" {
  if (score >= 99.5) return "Peak - your absolute best";
  if (score >= 70) return "Fabulous";
  if (score >= 50) return "Good";
  return "Needs work";
}

export function calculateDailyScore(record: DailyTrackingRecord): DailyScoreResult {
  const waterBottles = Math.max(0, record.waterBottles || 0);

  // Exam Focus Mode (up to Dec 26, 2026): College Exam Whole Units (90 pts) + Water (10 pts) = 100 pts
  if (!isPostExamDate(record.date)) {
    let collegeScore = 0;
    const unitsCount = Math.min(4, (record.examUnitsCompleted || []).length);
    if (record.collegeCompleted || unitsCount >= 4) {
      collegeScore = 90;
    } else if (unitsCount > 0) {
      collegeScore = Math.round((unitsCount / 4) * 90 * 10) / 10;
    } else if ((record.collegeMinutes || 0) > 0) {
      collegeScore = Math.min(90, Math.round(((record.collegeMinutes || 0) / 60) * 90 * 10) / 10);
    }

    const waterScore = Math.min(10, Math.round((Math.min(waterBottles, 4) / 4) * 10 * 10) / 10);
    const totalScore = Math.min(100, Math.max(0, Math.round((collegeScore + waterScore) * 10) / 10));

    return {
      date: record.date,
      mlScore: 0,
      rustScore: 0,
      sittingScore: 0,
      collegeScore,
      gymScore: 0,
      waterScore,
      syllabusScore: 0,
      totalScore,
      label: getScoreLabel(totalScore)
    };
  }

  // Post-Exam Point Allotment System (Dec 27 onwards):
  // 1. ML learning: 30 points
  const mlScore = record.mlCompleted ? 30 : 0;

  // 2. Rust learning: 10 points
  const rustScore = record.rustCompleted ? 10 : 0;

  // 3. Gym: 6 points
  const gymScore = record.gymCompleted ? 6 : 0;

  // 4. Drink water (4 bottles = 2L): 4 points (1 pt per bottle)
  const waterScore = Math.min(4, Math.round((Math.min(waterBottles, 4) / 4) * 4 * 10) / 10);

  // 5. College studies: 10 points (60m target)
  let collegeScore = 0;
  if (record.collegeCompleted || (record.collegeMinutes || 0) >= 60) {
    collegeScore = 10;
  } else {
    collegeScore = Math.min(10, Math.round(((record.collegeMinutes || 0) / 60) * 10 * 10) / 10);
  }

  // 6. Sit empty 4-6 hr: 40 points (4h/240m baseline achieves full 40 pts)
  let sittingScore = 0;
  const sittingMinutes = Math.max(0, record.sittingMinutes || 0);
  if (record.sittingCompleted || sittingMinutes >= 240) {
    sittingScore = 40;
  } else if (sittingMinutes > 0) {
    sittingScore = Math.min(40, Math.round((sittingMinutes / 240) * 40 * 10) / 10);
  }

  const rawTotal = mlScore + rustScore + gymScore + waterScore + collegeScore + sittingScore;
  const totalScore = Math.min(100, Math.max(0, Math.round(rawTotal * 10) / 10));

  return {
    date: record.date,
    mlScore,
    rustScore,
    sittingScore,
    collegeScore,
    gymScore,
    waterScore,
    syllabusScore: mlScore + rustScore, // 40 pts max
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
      Boolean(rec.sittingCompleted) ||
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

export function calculateBestStreak(records: Record<string, DailyTrackingRecord>): number {
  const activeDates = Object.keys(records)
    .filter((dateStr) => {
      const rec = records[dateStr];
      if (!rec) return false;
      const score = calculateDailyScore(rec).totalScore;
      return (
        score > 0 ||
        Boolean(rec.mlCompleted) ||
        Boolean(rec.rustCompleted) ||
        Boolean(rec.sittingCompleted) ||
        (rec.sittingMinutes || 0) > 0 ||
        Boolean(rec.collegeCompleted) ||
        Boolean(rec.gymCompleted) ||
        (rec.waterBottles || 0) > 0
      );
    })
    .sort();

  if (activeDates.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < activeDates.length; i++) {
    if (getDaysDiff(activeDates[i - 1], activeDates[i]) === 1) {
      current++;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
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

      const calculatedMLDay = getMLDayForDate(dateStr);
      const calculatedRustDay = getRustDayForDate(dateStr);

      const record = records[dateStr] || {
        date: dateStr,
        mlCompleted: false,
        mlDayNumber: calculatedMLDay,
        rustCompleted: false,
        rustDayNumber: calculatedRustDay,
        syllabusNotes: "",
        sittingMinutes: 0,
        sittingNotes: "",
        collegeMinutes: 0,
        collegeCompleted: false,
        collegeSkipped: false,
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
