import * as webpush from "web-push";
import { DailyTrackingRecord, PushSubscriptionItem } from "@/types/tracker";
import { getMLPlanForDay, getRustPlanForDay } from "@/data/syllabus";
import { isBeforeDec1, calculateDailyScore } from "./scoring";
import { getExamEventOnDate, getNextUpcomingExam } from "@/data/examSchedule";
import { getCollegePlanForDate } from "@/data/collegeStudyPlan";
import { getLunarObservance } from "@/data/lunarCalendar";

// Standard VAPID keys for Web Push. Override in production using env variables:
// VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
const DEFAULT_VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY || "BP3t5ZGFmKN4n4GyOAsKQ5rv2lBTUJ3_WxrXzIwDoJoaTYtoBacuRiS2k0uhunC5wW-CV6BV3XNseVH3GLOEnjQ";
const DEFAULT_VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || "Asd7Y3xt4e_Feyf9ovPyknXW2gWarB4FnD3qu4xS_Rw";
const DEFAULT_VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:admin@personalstudytracker.com";

let isVapidConfigured = false;
function configureVapid() {
  if (!isVapidConfigured) {
    webpush.setVapidDetails(
      DEFAULT_VAPID_SUBJECT,
      DEFAULT_VAPID_PUBLIC,
      DEFAULT_VAPID_PRIVATE
    );
    isVapidConfigured = true;
  }
}

export function getPublicVapidKey(): string {
  return DEFAULT_VAPID_PUBLIC;
}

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

  // 1. ML Learning (30 pts)
  if (!record.mlCompleted) {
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

export async function sendWebPushToSubscriptions(
  subscriptions: PushSubscriptionItem[],
  title: string,
  body: string
): Promise<{ sent: number; failed: number; invalidEndpoints: string[] }> {
  configureVapid();

  let sent = 0;
  let failed = 0;
  const invalidEndpoints: string[] = [];

  const payload = JSON.stringify({
    title,
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    url: "/"
  });

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth
          }
        },
        payload,
        {
          TTL: 86400,
          urgency: "high"
        }
      );
      sent++;
    } catch (err: unknown) {
      failed++;
      // If subscription expired or unsubscribed (404 or 410 Gone)
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        invalidEndpoints.push(sub.endpoint);
      }
    }
  }

  return { sent, failed, invalidEndpoints };
}
