import { DailyTrackingRecord, DailyScoreBreakdown, WeeklyScoreSummary } from "@/types/tracker";

export const EXAM_START_DATE = "2026-12-16"; // 16 December
export const GYM_START_DATE = "2026-12-01";  // 1 December

export function isBeforeDec1(dateStr: string): boolean {
  return dateStr < GYM_START_DATE;
}

export function calculateDailyScore(record: DailyTrackingRecord): DailyScoreBreakdown {
  const dateStr = record.date;
  const beforeDec1 = isBeforeDec1(dateStr);

  // 1. Sitting Focus Score (40% Weight)
  // 4-6h (240-360m) is the daily standard. >= 360m gets full 40 points.
  // 240m gives at least 32 points. >360m enters incredible territory.
  const sittingMinutes = record.sittingMinutes || 0;
  let sittingScore = 0;
  if (sittingMinutes >= 360) {
    sittingScore = 40;
  } else if (sittingMinutes >= 240) {
    // 32 to 40 scaled linearly between 4h and 6h
    sittingScore = 32 + ((sittingMinutes - 240) / 120) * 8;
  } else {
    // 0 to 32 scaled linearly between 0 and 4h
    sittingScore = (sittingMinutes / 240) * 32;
  }
  sittingScore = Math.min(40, Math.max(0, Math.round(sittingScore * 10) / 10));

  // 2. Main Parallel Studies (40% Weight total: 20% ML + 20% Rust)
  const mlScore = record.mlCompleted ? 20 : 0;
  const rustScore = record.rustCompleted ? 20 : 0;
  const mainStudyScore = mlScore + rustScore;

  // 3. Gym, College & Water (20% Weight total)
  // College studies: 10% (Target 60 mins)
  // Water: 5% (Target 2000 ml)
  // Gym: 5% (Completed workout or rest day logged)
  let collegeScore = 0;
  if (beforeDec1 && record.collegeSkipped) {
    // Allowed to skip before Dec 1 with full credit per user instruction
    collegeScore = 10;
  } else {
    const cMins = record.collegeStudyMinutes || 0;
    collegeScore = Math.min(10, Math.round((cMins / 60) * 10 * 10) / 10);
  }

  // Water Score (5%)
  const waterMl = record.waterMl || 0;
  const waterScore = Math.min(5, Math.round((waterMl / 2000) * 5 * 10) / 10);

  // Gym Score (5%)
  let gymScore = 0;
  if (beforeDec1) {
    // Gym tracker officially starts 1 Dec; auto-credited or bonus prior to Dec 1
    gymScore = 5;
  } else {
    gymScore = record.gymCompleted ? 5 : 0;
  }

  const secondaryScore = Math.min(20, Math.round((collegeScore + waterScore + gymScore) * 10) / 10);

  // Total Daily Score (0 - 100)
  const rawTotal = sittingScore + mainStudyScore + secondaryScore;
  const totalScore = Math.min(100, Math.max(0, Math.round(rawTotal * 10) / 10));

  let tier: "needs-push" | "good" | "fabulous" | "extreme" = "needs-push";
  let tierLabel = "Needs a Push";
  let feedback = "Get moving! Complete your sitting focus and parallel studies today.";

  if (totalScore >= 99) {
    tier = "extreme";
    tierLabel = "Peak Hard Work / Extremely Best! 🏆";
    feedback = "Phenomenal! 100% completed. You are doing the absolute best you can do for yourself!";
  } else if (totalScore >= 70) {
    tier = "fabulous";
    tierLabel = "Fabulous! 🔥";
    feedback = "Going fabulous! You're dominating both parallel sprints and crushing study hours.";
  } else if (totalScore >= 50) {
    tier = "good";
    tierLabel = "Good 👍";
    feedback = "Solid progress! Above 50%. Keep this discipline steady.";
  }

  return {
    date: dateStr,
    sittingScore,
    sittingHours: Math.round((sittingMinutes / 60) * 10) / 10,
    mainStudyScore,
    mlDone: Boolean(record.mlCompleted),
    rustDone: Boolean(record.rustCompleted),
    secondaryScore,
    collegeScore,
    gymScore,
    waterScore,
    totalScore,
    tier,
    tierLabel,
    feedback
  };
}

export function calculateWeeklySummary(records: DailyTrackingRecord[], targetDateStr: string): WeeklyScoreSummary {
  // Take the 7 days ending at targetDateStr
  const targetDate = new Date(targetDateStr);
  const days: DailyTrackingRecord[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(targetDate);
    d.setDate(d.getDate() - i);
    const dStr = d.toISOString().split("T")[0];
    const rec = records.find(r => r.date === dStr) || {
      date: dStr,
      sittingMinutes: 0,
      mlCompleted: false,
      mlDayNumber: 0,
      rustCompleted: false,
      rustDayNumber: 0,
      collegeStudyMinutes: 0,
      collegeSkipped: isBeforeDec1(dStr),
      gymCompleted: false,
      waterMl: 0
    };
    days.push(rec);
  }

  const scores = days.map(d => calculateDailyScore(d));
  const avg = scores.reduce((sum, s) => sum + s.totalScore, 0) / 7;
  const roundedAvg = Math.round(avg * 10) / 10;

  let tier: "needs-push" | "good" | "fabulous" | "extreme" = "needs-push";
  let tierLabel = "Need to Step Up (<50%)";
  let message = "Your weekly average is under 50%. Lock in and focus on your daily sitting hours and syllabus.";

  if (roundedAvg >= 98) {
    tier = "extreme";
    tierLabel = "100% Extreme Beast Mode 🏆";
    message = "Incredible, hard work at its finest! You're performing at the highest tier imaginable.";
  } else if (roundedAvg >= 70) {
    tier = "fabulous";
    tierLabel = "Fabulous (>70%) 🔥";
    message = "You're going fabulous! Strong consistency across both parallel tracks.";
  } else if (roundedAvg >= 50) {
    tier = "good";
    tierLabel = "Good (>50%) 👍";
    message = "Good job! You've maintained >50% discipline for the week.";
  }

  const totalSittingMinutes = days.reduce((sum, d) => sum + (d.sittingMinutes || 0), 0);
  const totalWater = days.reduce((sum, d) => sum + (d.waterMl || 0), 0);
  const mlDoneCount = days.filter(d => d.mlCompleted).length;
  const rustDoneCount = days.filter(d => d.rustCompleted).length;
  const gymDoneCount = days.filter(d => d.gymCompleted).length;

  return {
    startDate: days[0].date,
    endDate: days[6].date,
    averageScore: roundedAvg,
    tier,
    tierLabel,
    message,
    daysLogged: days.filter(d => d.sittingMinutes > 0 || d.mlCompleted || d.rustCompleted).length,
    totalSittingHours: Math.round((totalSittingMinutes / 60) * 10) / 10,
    mlDaysCompleted: mlDoneCount,
    rustDaysCompleted: rustDoneCount,
    waterLitresDrank: Math.round((totalWater / 1000) * 10) / 10,
    gymSessionsDone: gymDoneCount
  };
}
