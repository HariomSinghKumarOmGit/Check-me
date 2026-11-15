import * as webpush from "web-push";
import { DailyTrackingRecord, PushSubscriptionItem } from "@/types/tracker";
import { getMLPlanForDay, getRustPlanForDay } from "@/data/syllabus";
import { isBeforeDec1 } from "./scoring";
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

  // 1. Track A (ML)
  if (!record.mlCompleted) {
    const plan = getMLPlanForDay(record.mlDayNumber);
    const detail = plan ? ` (Vids ${plan.startVid}-${plan.endVid})` : "";
    pending.push(`Track A Day ${record.mlDayNumber} pending${detail}`);
  }

  // 2. Track B (Rust)
  if (!record.rustCompleted) {
    pending.push(`Track B Day ${record.rustDayNumber} pending`);
  }

  // 3. Sitting Hours (Target 6h = 360m, Baseline 4h = 240m)
  const sitting = record.sittingMinutes || 0;
  if (sitting < 360) {
    const remMins = 360 - sitting;
    const h = Math.floor(remMins / 60);
    const m = remMins % 60;
    const timeStr = h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
    pending.push(`${timeStr} sitting left`);
  }

  // 4. College Study (1 hour/day targeted subject & unit)
  const collegePlan = getCollegePlanForDate(record.date);
  if (!record.collegeCompleted && (record.collegeMinutes || 0) < 60) {
    const leftMins = 60 - (record.collegeMinutes || 0);
    pending.push(`College 1h (${collegePlan.subjectCode} Unit ${collegePlan.unitNumber}) ${leftMins}m left`);
  }

  // 5. Gym (from 1 Dec)
  const beforeDec1 = isBeforeDec1(record.date);
  if (!beforeDec1 && !record.gymCompleted) {
    pending.push("Gym pending");
  }

  if (pending.length === 0) {
    if (examToday && examToday.type !== "holiday") {
      return {
        title: `Exam Today: ${examToday.code} 🎯`,
        body: `All daily targets done! Focus on ${examToday.subject} revision and ace the exam!`,
        pendingList: []
      };
    }
    return {
      title: "All Goals Finished Today 🏆",
      body: "You've finished your syllabus tasks, sitting hours, and daily goals. Peak discipline!",
      pendingList: []
    };
  }

  const reminderTitle = examToday && examToday.type !== "holiday"
    ? `Exam Today: ${examToday.code} • 4h Lagging Check`
    : nextExam.event && nextExam.daysRemaining <= 2
    ? `Exam in ${nextExam.daysRemaining}d (${nextExam.event.code}) • 4h Check`
    : "4-Hour Study Lagging Check";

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
    icon: "/icons/icon.svg",
    badge: "/icons/icon.svg",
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
        payload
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
