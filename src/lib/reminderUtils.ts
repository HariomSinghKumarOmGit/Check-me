import { DailyTrackingRecord } from "@/types/tracker";
import { getMLPlanForDay, isMLActiveOnDate, isPostExamDate } from "@/data/syllabus";
import { calculateDailyScore } from "./scoring";
import { getExamEventOnDate, getNextUpcomingExam } from "@/data/examSchedule";
import { getCollegePlanForDate } from "@/data/collegeStudyPlan";

/**
 * Build reminder notification listing exactly what is still unfinished today:
 * e.g. "Track A Day 7 pending • 2h 10m sitting left • College 1h pending"
 */
export function buildPendingReminderText(record: DailyTrackingRecord): { title: string; body: string; pendingList: string[] } {
  const pending: string[] = [];

  // Check today's exam and upcoming exams
  const examToday = getExamEventOnDate(record.date);
  const nextExam = getNextUpcomingExam(record.date);

  // Check First Half & Second Half Logs
  const now = new Date();
  const currentHour = now.getHours();
  if (currentHour >= 14 && !(record.firstHalfLog || record.syllabusNotes)) {
    pending.push("First Half Log pending (midday reached)");
  }
  if (currentHour >= 20 && !(record.secondHalfLog || record.sittingNotes)) {
    pending.push("Second Half Log pending (log before sleep)");
  }

  let examUrgentPrefix = "";
  if (examToday && examToday.type !== "holiday") {
    const tipPreview = examToday.studyTips && examToday.studyTips.length > 0
      ? ` — Revise: ${examToday.studyTips.slice(0, 2).join(", ")}`
      : "";
    examUrgentPrefix = `🚨 TODAY'S EXAM: ${examToday.code} (${examToday.subject})!${tipPreview}`;
  } else if (nextExam.event && nextExam.daysRemaining <= 2) {
    const tipPreview = nextExam.event.studyTips && nextExam.event.studyTips.length > 0
      ? ` — Revise: ${nextExam.event.studyTips.slice(0, 2).join(", ")}`
      : "";
    examUrgentPrefix = `⏳ Exam ${nextExam.daysRemaining === 1 ? "Tomorrow" : "in 2 days"}: ${nextExam.event.code} (${nextExam.event.subject})${tipPreview}`;
  }

  const postExam = isPostExamDate(record.date);

  if (postExam) {
    // 1. ML Learning (30 pts) — only active from Dec 27 onwards (after exams)
    if (isMLActiveOnDate(record.date) && !record.mlCompleted) {
      const plan = getMLPlanForDay(record.mlDayNumber);
      const detail = plan ? ` (Vids ${plan.startVid}-${plan.endVid})` : "";
      pending.push(`ML Learning pending${detail} [30 pts]`);
    }

    // 2. Rust Learning (10 pts)
    if (!record.rustCompleted) {
      pending.push(`Rust Learning pending [10 pts]`);
    }

    // 3. Sit Empty 4-6 hr (40 pts: 240m baseline)
    const sitting = record.sittingMinutes || 0;
    if (!record.sittingCompleted && sitting < 240) {
      const remMins = 240 - sitting;
      const h = Math.floor(remMins / 60);
      const m = remMins % 60;
      const timeStr = h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
      pending.push(`Sit empty 4-6h: ${timeStr} left [40 pts]`);
    }

    // 4. College Study (10 pts: 60m target)
    const collegePlan = getCollegePlanForDate(record.date);
    if (!record.collegeCompleted && (record.collegeMinutes || 0) < 60) {
      const leftMins = 60 - (record.collegeMinutes || 0);
      pending.push(`College (${collegePlan.subjectCode}) ${leftMins}m left [10 pts]`);
    }

    // 5. Gym (6 pts)
    if (!record.gymCompleted) {
      pending.push("Gym pending [6 pts]");
    }

    // 6. Drink Water (4 pts: 4 bottles)
    const water = record.waterBottles || 0;
    if (water < 4) {
      pending.push(`Water: ${4 - water} bottles left [4 pts]`);
    }
  } else {
    // Exam Focus Mode (<= Dec 26): College Exam Whole Units (90 pts) + Water (10 pts)
    const activeExam = examToday || nextExam.event;
    const unitsDone = (record.examUnitsCompleted || []).length;
    if (!record.collegeCompleted && unitsDone < 4) {
      const code = activeExam ? activeExam.code : "Exam";
      pending.push(`${code} Units: ${4 - unitsDone}/4 units left [90 pts]`);
    }

    const water = record.waterBottles || 0;
    if (water < 4) {
      pending.push(`Water: ${4 - water} bottles left [10 pts]`);
    }
  }

  const scoreResult = calculateDailyScore(record);

  if (pending.length === 0) {
    if (examToday && examToday.type !== "holiday") {
      return {
        title: `Exam Today: ${examToday.code} 🎯 • 100/100 Pts!`,
        body: `All daily targets done! 100/100 points allotted. Focus on ${examToday.subject} revision!`,
        pendingList: []
      };
    }
    return {
      title: "100/100 Points Allotted Today 🏆",
      body: "You've completed ML, Rust, Sitting 4-6h, College, Gym, and Water. Peak discipline!",
      pendingList: []
    };
  }

  const reminderTitle = examToday && examToday.type !== "holiday"
    ? `Exam Today: ${examToday.code} • ${scoreResult.totalScore}/100 Pts`
    : nextExam.event && nextExam.daysRemaining <= 2
    ? `Exam in ${nextExam.daysRemaining}d • ${scoreResult.totalScore}/100 Pts`
    : `Daily Tracker • ${scoreResult.totalScore}/100 Pts Allotted`;

  const allItems = examUrgentPrefix ? [examUrgentPrefix, ...pending] : pending;

  return {
    title: reminderTitle,
    body: allItems.join(" • "),
    pendingList: pending
  };
}
