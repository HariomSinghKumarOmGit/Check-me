/**
 * Push Notification Master Plan for November & December 2026.
 * Formats daily lagging reminders, exam alerts, and 1-hour college study assignments.
 */

import { getCollegePlanForDate } from "./collegeStudyPlan";
import { getExamEventOnDate, getNextUpcomingExam } from "./examSchedule";
import { getLunarObservance } from "./lunarCalendar";
import { getMLPlanForDay, getRustPlanForDay } from "./syllabus";

export interface ScheduledPushNotification {
  date: string; // YYYY-MM-DD
  morningBrief: {
    title: string;
    body: string;
  };
  afternoonCheck: {
    title: string;
    body: string;
  };
  eveningFinalCheck: {
    title: string;
    body: string;
  };
}

export function generateDailyNotification(
  dateStr: string,
  mlDayNumber: number = 1,
  rustDayNumber: number = 1
): ScheduledPushNotification {
  const collegePlan = getCollegePlanForDate(dateStr);
  const examToday = getExamEventOnDate(dateStr);
  const nextExam = getNextUpcomingExam(dateStr);
  const lunarObs = getLunarObservance(dateStr);
  const mlPlan = getMLPlanForDay(mlDayNumber);
  const rustPlan = getRustPlanForDay(rustDayNumber);

  // Observance symbol prefix
  const lunarPrefix = lunarObs ? `${lunarObs.symbols.join(" ")} ${lunarObs.observance}: ` : "";

  // Morning Title (7:00 AM Allotment Routine)
  let morningTitle = "🌅 7:00 AM Points Allotment & Daily Pulse (100 Pts)";
  if (examToday && examToday.type === "lab") {
    morningTitle = `🔬 TODAY'S LAB PRACTICAL (Shift 2: 1:30 PM): ${examToday.code} (${examToday.subject})`;
  } else if (examToday && examToday.type !== "holiday") {
    morningTitle = `🚨 TODAY'S EXAM: ${examToday.code} (${examToday.subject}) • 7:00 AM Allotment`;
  } else if (lunarObs) {
    morningTitle = `${lunarObs.symbols.join(" ")} ${lunarObs.observance} • 7:00 AM Points Allotment`;
  }

  // Morning Body (Allotted Points Breakdown)
  const morningParts = [
    `ML Learning (30 pts)`,
    `Sit Empty 4-6h (40 pts)`,
    `Rust Learning (10 pts)`,
    `College 1h: ${collegePlan.subjectCode} Unit ${collegePlan.unitNumber} (10 pts)`,
    `Gym (6 pts)`,
    `Water 4 bottles (4 pts)`
  ];
  if (examToday && examToday.type !== "holiday") {
    morningParts.unshift(`Exam Focus: ${examToday.studyTips.slice(0, 2).join("; ")}`);
  }

  // Afternoon Check
  let afternoonTitle = "⚡ 4-Hour Midday Progress Check";
  if (nextExam.event && nextExam.daysRemaining === 1) {
    afternoonTitle = `⏳ Exam Tomorrow: ${nextExam.event.code} • 4h Check`;
  }

  const afternoonBody = [
    `Don't let college slip: 1h on ${collegePlan.subjectCode} Unit ${collegePlan.unitNumber}`,
    `Sitting goal: 6h deep work`,
    `Hydration: 4 bottles`
  ].join(" • ");

  // Evening Final Check
  const eveningTitle = "🌙 Evening Study Pulse & Wrap-up";
  const eveningBody = [
    `Have you logged 1h for ${collegePlan.subjectCode}? (${collegePlan.keyFormulaOrDiagram})`,
    `Track your streak in Daily Pulse before midnight!`,
    lunarPrefix ? `${lunarPrefix}${lunarObs?.notes}` : "Prepare ahead for tomorrow"
  ].filter(Boolean).join(" • ");

  return {
    date: dateStr,
    morningBrief: {
      title: morningTitle,
      body: morningParts.join(" • ")
    },
    afternoonCheck: {
      title: afternoonTitle,
      body: afternoonBody
    },
    eveningFinalCheck: {
      title: eveningTitle,
      body: eveningBody
    }
  };
}
