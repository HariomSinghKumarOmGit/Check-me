/**
 * Push Notification Master Plan for November & December 2026.
 * Formats 4 Mandatory Daily Push Reminders (7:00 AM, 12:30 PM, 5:30 PM, 9:00 PM)
 * and dynamic 4-Hour Post-Wake Calculator Notifications.
 */

import { getCollegePlanForDate } from "./collegeStudyPlan";
import { getExamEventOnDate, getNextUpcomingExam } from "./examSchedule";
import { getLunarObservance } from "./lunarCalendar";
import { getMLPlanForDay, getRustPlanForDay, isMLActiveOnDate, isPostExamDate } from "./syllabus";
import { DailyTrackingRecord } from "@/types/tracker";
import { calculateDailyScore } from "@/lib/scoring";
import { buildPendingReminderText } from "@/lib/reminderUtils";
import { Wake4HourStatus } from "@/lib/sleepSchedule";

export type MandatoryPushSlot = "7am" | "1230pm" | "530pm" | "9pm";

export const MANDATORY_PUSH_SLOTS: {
  slot: MandatoryPushSlot;
  timeStr: string;
  name: string;
  description: string;
}[] = [
  {
    slot: "7am",
    timeStr: "7:00 AM",
    name: "Morning Points Allotment",
    description: "Daily 100-pt goals, morning pulse, exam/syllabus focus, gym & water"
  },
  {
    slot: "1230pm",
    timeStr: "12:30 PM",
    name: "Midday Check-in & First Half",
    description: "First half review, ML learning progress, 4-6h sitting goal check"
  },
  {
    slot: "530pm",
    timeStr: "5:30 PM",
    name: "Evening College & Sitting Target",
    description: "Mandatory 1h college unit assignment & deep work sitting time"
  },
  {
    slot: "9pm",
    timeStr: "9:00 PM",
    name: "Night Wrap-up & Streak Defense",
    description: "Second half log, 100-pt score tally, streak protection before sleep"
  }
];

export interface PushNotificationPayload {
  title: string;
  body: string;
  tag: string;
  slot: MandatoryPushSlot | "calculator";
}

export interface ScheduledPushNotification {
  date: string; // YYYY-MM-DD
  // 4 Mandatory Daily Push Reminders
  sevenAmBrief: PushNotificationPayload;
  twelveThirtyCheck: PushNotificationPayload;
  fiveThirtyCheck: PushNotificationPayload;
  ninePmCheck: PushNotificationPayload;

  // Backwards compatibility for existing UI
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

/**
 * Returns the exact tailored notification for one of the 4 mandatory daily slots:
 * 7:00 AM, 12:30 PM, 5:30 PM, or 9:00 PM.
 * Dynamically adjusts message if today's DailyTrackingRecord is provided.
 */
export function getMandatorySlotNotification(
  dateStr: string,
  slot: MandatoryPushSlot,
  record?: DailyTrackingRecord
): PushNotificationPayload {
  const collegePlan = getCollegePlanForDate(dateStr);
  const examToday = getExamEventOnDate(dateStr);
  const nextExam = getNextUpcomingExam(dateStr);
  const lunarObs = getLunarObservance(dateStr);
  const mlPlan = getMLPlanForDay(record?.mlDayNumber || 1);

  // Observance symbol prefix
  const lunarPrefix = lunarObs ? `${lunarObs.symbols.join(" ")} ${lunarObs.observance}: ` : "";

  switch (slot) {
    case "7am": {
      // 1. 07:00 AM - Mandatory Morning Points Allotment Routine (100 Pts)
      let title = "🌅 7:00 AM Points Allotment & Daily Pulse (100 Pts)";
      if (examToday && examToday.type === "lab") {
        title = `🔬 TODAY'S LAB PRACTICAL (Shift 2: 1:30 PM): ${examToday.code} (${examToday.subject})`;
      } else if (examToday && examToday.type !== "holiday") {
        title = `🚨 TODAY'S EXAM: ${examToday.code} (${examToday.subject}) • 7:00 AM Allotment`;
      } else if (lunarObs) {
        title = `${lunarObs.symbols.join(" ")} ${lunarObs.observance} • 7:00 AM Points Allotment`;
      }

      const activeExam = examToday || nextExam.event;
      const bodyParts = isPostExamDate(dateStr)
        ? [
            isMLActiveOnDate(dateStr)
              ? `ML Learning: Day ${record?.mlDayNumber || 1}${mlPlan ? ` (${mlPlan.title})` : ""} [30 pts]`
              : `ML / NumPy Playlist: Starts Dec 27 (Post-Exams)`,
            `Sit Empty 4-6h [40 pts]`,
            `Rust Learning [10 pts]`,
            `College 1h: ${collegePlan.subjectCode} Unit ${collegePlan.unitNumber} [10 pts]`,
            `Gym [6 pts]`,
            `Water 4 bottles [4 pts]`
          ]
        : [
            `Exam Focus: ${activeExam ? `${activeExam.code} (${activeExam.subject})` : collegePlan.subjectCode} — Cover All 4 Units [90 pts]`,
            `Water 4 bottles (2L) [10 pts]`,
            `ML, Rust, Sitting & Gym shifted to Dec 27`
          ];
      if (examToday && examToday.type !== "holiday") {
        bodyParts.unshift(`Exam Focus: ${examToday.studyTips.slice(0, 2).join("; ")}`);
      }

      return {
        title,
        body: bodyParts.join(" • "),
        tag: `mandatory-7am-${dateStr}`,
        slot: "7am"
      };
    }

    case "1230pm": {
      // 2. 12:30 PM - Mandatory Midday Progress Check & First Half Review
      let title = "⚡ 12:30 PM Midday Check-in & First Half";
      if (examToday && examToday.type === "lab") {
        title = `🔬 12:30 PM Check • Lab Practical starts at 1:30 PM! (${examToday.code})`;
      } else if (nextExam.event && nextExam.daysRemaining === 1) {
        title = `⏳ Exam Tomorrow: ${nextExam.event.code} • 12:30 PM Midday Check`;
      }

      const bodyParts: string[] = [];
      if (record) {
        bodyParts.push(record.mlCompleted ? "ML: Completed! (30 pts)" : `ML: Pending${mlPlan ? ` (Vids ${mlPlan.startVid}-${mlPlan.endVid})` : ""} [30 pts]`);
        const sittingMins = record.sittingMinutes || 0;
        const sittingHrs = Math.floor(sittingMins / 60);
        const sittingRemM = sittingMins % 60;
        bodyParts.push(`Sitting: ${sittingHrs}h ${sittingRemM}m logged (target 4-6h)`);
        if (!(record.firstHalfLog || record.syllabusNotes)) {
          bodyParts.push("First Half log pending — take 2 mins to log your morning!");
        }
      } else {
        bodyParts.push(`ML progress check`, `Sitting goal: 4-6h deep work`, `Review First Half`);
      }
      bodyParts.push(`College 1h: ${collegePlan.subjectCode} Unit ${collegePlan.unitNumber}`);
      bodyParts.push(`Water: 4 bottles`);

      return {
        title,
        body: bodyParts.join(" • "),
        tag: `mandatory-1230pm-${dateStr}`,
        slot: "1230pm"
      };
    }

    case "530pm": {
      // 3. 05:30 PM - Mandatory Evening College Study & Deep Sitting Target
      const title = "📚 5:30 PM College Study & Sitting Check";
      const bodyParts: string[] = [];

      if (record) {
        if (record.collegeCompleted) {
          bodyParts.push(`College 1h: Done! (10 pts)`);
        } else {
          const leftMins = 60 - (record.collegeMinutes || 0);
          bodyParts.push(`College: ${leftMins > 0 ? `${leftMins}m left` : "1h pending"} on ${collegePlan.subjectCode} Unit ${collegePlan.unitNumber} [10 pts]`);
        }

        const sittingMins = record.sittingMinutes || 0;
        if (sittingMins < 240) {
          const remMins = 240 - sittingMins;
          const h = Math.floor(remMins / 60);
          const m = remMins % 60;
          bodyParts.push(`Sit empty: ${h > 0 ? `${h}h ${m}m` : `${m}m`} remaining to hit 4h baseline`);
        } else {
          bodyParts.push(`Sitting: ${Math.floor(sittingMins / 60)}h ${sittingMins % 60}m completed!`);
        }

        bodyParts.push(record.rustCompleted ? "Rust: Completed! (10 pts)" : "Rust: Pending [10 pts]");
      } else {
        bodyParts.push(`Mandatory 1h College Block: ${collegePlan.subjectCode} Unit ${collegePlan.unitNumber}`);
        bodyParts.push(`Formula: ${collegePlan.keyFormulaOrDiagram}`);
        bodyParts.push(`Sit empty 4-6h deep focus`);
      }

      return {
        title,
        body: bodyParts.join(" • "),
        tag: `mandatory-530pm-${dateStr}`,
        slot: "530pm"
      };
    }

    case "9pm": {
      // 4. 09:00 PM - Mandatory Night Wrap-up, Second Half Log & Streak Defense
      const title = "🌙 9:00 PM Night Wrap-up & Streak Defense";
      const bodyParts: string[] = [];

      if (record) {
        const score = calculateDailyScore(record);
        bodyParts.push(`Today's Score: ${score.totalScore}/100 Pts Allotted (${score.label})`);
        if (!(record.secondHalfLog || record.sittingNotes)) {
          bodyParts.push(`Log your Second Half in Check me before sleep!`);
        }
        const pending: string[] = [];
        if (!record.mlCompleted) pending.push("ML");
        if (!record.rustCompleted) pending.push("Rust");
        if ((record.sittingMinutes || 0) < 240) pending.push("Sitting 4h");
        if (!record.collegeCompleted) pending.push(`College (${collegePlan.subjectCode})`);
        if (pending.length > 0) {
          bodyParts.push(`Still pending: ${pending.join(", ")}`);
        } else {
          bodyParts.push("All core targets crushed today! 🏆");
        }
      } else {
        bodyParts.push(`Log Second Half & Daily Pulse before bed!`);
        bodyParts.push(`Have you logged 1h for ${collegePlan.subjectCode}? (${collegePlan.keyFormulaOrDiagram})`);
      }

      if (lunarPrefix && lunarObs?.notes) {
        bodyParts.push(`${lunarPrefix}${lunarObs.notes}`);
      }
      bodyParts.push("Defend your streak before midnight!");

      return {
        title,
        body: bodyParts.join(" • "),
        tag: `mandatory-9pm-${dateStr}`,
        slot: "9pm"
      };
    }
  }
}

/**
 * Returns dynamic wake-based calculator notification based on 4-hour post-wake intervals.
 */
export function getCalculatorWakeNotification(
  record: DailyTrackingRecord,
  wakeStatus: Wake4HourStatus
): PushNotificationPayload {
  const { title, body } = buildPendingReminderText(record);
  const milestoneLabel = wakeStatus.currentMilestoneHour > 0
    ? `⏰ ${wakeStatus.currentMilestoneHour}h Wake Reminder`
    : `⏰ 4-Hour Wake Reminder`;

  return {
    title: `${milestoneLabel} • ${title}`,
    body,
    tag: `calculator-wake-${wakeStatus.currentMilestoneHour}h-${record.date}`,
    slot: "calculator"
  };
}

/**
 * Master generator returning all 4 mandatory daily alerts plus legacy aliases.
 */
export function generateDailyNotification(
  dateStr: string,
  mlDayNumber: number = 1,
  rustDayNumber: number = 1
): ScheduledPushNotification {
  const dummyRec: DailyTrackingRecord = {
    date: dateStr,
    mlCompleted: false,
    mlDayNumber,
    rustCompleted: false,
    rustDayNumber,
    syllabusNotes: "",
    sittingMinutes: 0,
    sittingNotes: "",
    collegeMinutes: 0,
    collegeCompleted: false,
    gymCompleted: false,
    waterBottles: 0,
    dismissedExamReminder: false
  };

  const sevenAm = getMandatorySlotNotification(dateStr, "7am", dummyRec);
  const twelveThirty = getMandatorySlotNotification(dateStr, "1230pm", dummyRec);
  const fiveThirty = getMandatorySlotNotification(dateStr, "530pm", dummyRec);
  const ninePm = getMandatorySlotNotification(dateStr, "9pm", dummyRec);

  return {
    date: dateStr,
    sevenAmBrief: sevenAm,
    twelveThirtyCheck: twelveThirty,
    fiveThirtyCheck: fiveThirty,
    ninePmCheck: ninePm,

    // Backwards compatibility aliases
    morningBrief: {
      title: sevenAm.title,
      body: sevenAm.body
    },
    afternoonCheck: {
      title: twelveThirty.title,
      body: twelveThirty.body
    },
    eveningFinalCheck: {
      title: ninePm.title,
      body: ninePm.body
    }
  };
}
