import { DailyTrackingRecord, DailyScoreResult, WeekScoreSummary } from "@/types/tracker";

export const EXAM_TARGET_DATE = "2026-12-16";
export const GYM_START_DATE = "2026-12-01";

export function isBeforeDec1(dateStr: string): boolean {
  return dateStr < GYM_START_DATE;
}

export function getDaysUntilExam(targetDateStr: string = EXAM_TARGET_DATE): number {
  const target = new Date(targetDateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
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
  todayDateStr: string = new Date().toISOString().split("T")[0]
): number {
  let streak = 0;
  const current = new Date(todayDateStr + "T00:00:00");

  // Check if today has any activity
  const todayRec = records[todayDateStr];
  const todayScore = todayRec ? calculateDailyScore(todayRec).totalScore : 0;
  const todayHasActivity =
    todayScore > 0 ||
    Boolean(todayRec?.mlCompleted) ||
    Boolean(todayRec?.rustCompleted) ||
    (todayRec?.sittingMinutes || 0) > 0 ||
    Boolean(todayRec?.collegeCompleted);

  // If today has activity, include today; otherwise check starting from yesterday
  if (todayHasActivity) {
    streak++;
  }

  // Count backwards day by day
  let checkDate = new Date(current);
  checkDate.setDate(checkDate.getDate() - 1);

  for (let i = 0; i < 60; i++) {
    const dateStr = checkDate.toISOString().split("T")[0];
    const rec = records[dateStr];
    if (!rec) {
      // If we don't have recorded data, allow a default fallback if it's the start date
      break;
    }
    const score = calculateDailyScore(rec).totalScore;
    const hasActivity =
      score > 0 ||
      rec.mlCompleted ||
      rec.rustCompleted ||
      rec.sittingMinutes > 0 ||
      rec.collegeCompleted;

    if (hasActivity) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Generate week-by-week calendar structure from a given startDate (default 2026-11-16)
 * covering at least 5 weeks (35 days) up to and including exam week.
 */
export function buildWeeklyHistory(
  records: Record<string, DailyTrackingRecord>,
  startDateStr: string = "2026-11-16",
  todayDateStr: string = new Date().toISOString().split("T")[0],
  numWeeks: number = 5
): WeekScoreSummary[] {
  const result: WeekScoreSummary[] = [];

  // Parse start date, align to Monday
  const startDate = new Date(startDateStr + "T00:00:00");
  const dayOfWeek = startDate.getDay(); // 0 is Sun, 1 is Mon
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(startDate);
  monday.setDate(monday.getDate() + diffToMonday);

  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  for (let w = 0; w < numWeeks; w++) {
    const weekStart = new Date(monday);
    weekStart.setDate(weekStart.getDate() + w * 7);

    const weekDays = [];
    let weekScoreSum = 0;

    for (let d = 0; d < 7; d++) {
      const currentDay = new Date(weekStart);
      currentDay.setDate(currentDay.getDate() + d);
      const dateStr = currentDay.toISOString().split("T")[0];

      const record = records[dateStr] || {
        date: dateStr,
        mlCompleted: false,
        mlDayNumber: 1,
        rustCompleted: false,
        rustDayNumber: 1,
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
        dayOfMonth: currentDay.getDate(),
        score: daily.totalScore,
        record,
        isToday: dateStr === todayDateStr
      });
    }

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    const averageScore = Math.round((weekScoreSum / 7) * 10) / 10;
    const startStr = weekStart.toISOString().split("T")[0];
    const endStr = weekEnd.toISOString().split("T")[0];

    result.push({
      weekNumber: w + 1,
      label: `Week ${w + 1}`,
      startDate: startStr,
      endDate: endStr,
      days: weekDays,
      averageScore,
      tierLabel: getScoreLabel(averageScore)
    });
  }

  return result;
}
