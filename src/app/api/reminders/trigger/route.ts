import { NextRequest, NextResponse } from "next/server";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { sendWebPushToSubscriptions } from "@/lib/pushServer";
import { createDefaultRecord, createInitialState } from "@/lib/storage";
import { getWake4HourStatus } from "@/lib/sleepSchedule";
import {
  getMandatorySlotNotification,
  getCalculatorWakeNotification,
  MandatoryPushSlot
} from "@/data/pushNotificationsPlan";

const CRON_SECRET = process.env.CRON_SECRET || process.env.SYNC_PASSCODE || process.env.AUTH_SECRET;

function isAuthorized(request: NextRequest): boolean {
  if (!CRON_SECRET) {
    return true;
  }
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const cronSecretHeader = request.headers.get("x-cron-secret") || "";
  const querySecret = request.nextUrl.searchParams.get("secret") || "";
  const userAgent = request.headers.get("user-agent") || "";
  const isVercelCron = userAgent.toLowerCase().includes("vercel-cron");

  return (
    token === CRON_SECRET ||
    cronSecretHeader === CRON_SECRET ||
    querySecret === CRON_SECRET ||
    isVercelCron
  );
}

/**
 * Returns current date, hour, minute, and formatted time string in IST (Asia/Kolkata).
 * Guarantees correct timing regardless of server hosting region (UTC/US/EU).
 */
function getISTNow(d: Date = new Date()): {
  dateStr: string;
  hour: number;
  minute: number;
  timeStr: string;
} {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const parts = formatter.formatToParts(d);
  const m: Record<string, string> = {};
  for (const p of parts) {
    m[p.type] = p.value;
  }
  const dateStr = `${m.year}-${m.month}-${m.day}`;
  const hour = parseInt(m.hour || "0", 10);
  const minute = parseInt(m.minute || "0", 10);
  const timeStr = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")} IST`;

  return { dateStr, hour, minute, timeStr };
}

export async function GET(request: NextRequest) {
  return handleReminderTrigger(request);
}

export async function POST(request: NextRequest) {
  return handleReminderTrigger(request);
}

async function handleReminderTrigger(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized. Valid CRON_SECRET or secret param required." }, { status: 401 });
  }

  // Parse parameters from query string and body
  const searchParams = request.nextUrl.searchParams;
  let force = searchParams.get("force") === "true";
  let requestedSlot = searchParams.get("slot") as MandatoryPushSlot | "calculator" | "auto" | null;

  if (request.method === "POST") {
    try {
      const body = await request.clone().json().catch(() => ({}));
      if (body?.force !== undefined) force = Boolean(body.force);
      if (body?.slot) requestedSlot = body.slot;
    } catch {
      // ignore
    }
  }

  if (!requestedSlot) {
    requestedSlot = "auto";
  }

  // Get current IST time
  const istNow = getISTNow();
  const { dateStr, hour, minute, timeStr } = istNow;

  // Load persistence document
  const doc = await getStoredDocument();
  let state = doc?.state;
  if (!state) {
    state = createInitialState();
  }

  const subscriptions = state.pushSubscriptions || [];
  if (subscriptions.length === 0) {
    return NextResponse.json({
      success: false,
      message: "No registered device push subscriptions found on server. Please open Check me on your device and tap 'Enable Push Notifications'.",
      istTime: timeStr
    });
  }

  const todayRecord = state.dailyRecords[dateStr] || createDefaultRecord(dateStr);
  const mandatorySent = todayRecord.mandatoryRemindersSent || [];
  const wakeStatus = getWake4HourStatus(todayRecord, new Date());

  // Determine which notification to dispatch
  let targetAction: {
    type: "mandatory" | "calculator";
    slot?: MandatoryPushSlot;
    title: string;
    body: string;
    tag: string;
    milestoneHour?: number;
  } | null = null;

  if (requestedSlot === "7am" || requestedSlot === "1230pm" || requestedSlot === "530pm" || requestedSlot === "9pm") {
    // Explicit mandatory slot requested
    const notif = getMandatorySlotNotification(dateStr, requestedSlot, todayRecord);
    targetAction = {
      type: "mandatory",
      slot: requestedSlot,
      title: notif.title,
      body: notif.body,
      tag: notif.tag
    };
  } else if (requestedSlot === "calculator") {
    // Explicit dynamic calculator requested
    const notif = getCalculatorWakeNotification(todayRecord, wakeStatus);
    targetAction = {
      type: "calculator",
      title: notif.title,
      body: notif.body,
      tag: notif.tag,
      milestoneHour: wakeStatus.currentMilestoneHour
    };
  } else {
    // "auto" mode: evaluate mandatory schedules first, then wake calculator

    // 1. Check Mandatory Time Windows (IST):
    // 7:00 AM window: 06:30 - 08:30 IST
    // 12:30 PM window: 12:00 - 13:45 IST
    // 5:30 PM window: 17:00 - 18:45 IST
    // 9:00 PM window: 20:30 - 22:30 IST
    let matchedMandatorySlot: MandatoryPushSlot | null = null;

    if (hour === 7 || (hour === 6 && minute >= 30) || (hour === 8 && minute <= 30)) {
      matchedMandatorySlot = "7am";
    } else if ((hour === 12 && minute >= 0) || (hour === 13 && minute <= 45)) {
      matchedMandatorySlot = "1230pm";
    } else if ((hour === 17 && minute >= 0) || (hour === 18 && minute <= 45)) {
      matchedMandatorySlot = "530pm";
    } else if ((hour === 20 && minute >= 30) || hour === 21 || (hour === 22 && minute <= 30)) {
      matchedMandatorySlot = "9pm";
    }

    if (matchedMandatorySlot && (!mandatorySent.includes(matchedMandatorySlot) || force)) {
      const notif = getMandatorySlotNotification(dateStr, matchedMandatorySlot, todayRecord);
      targetAction = {
        type: "mandatory",
        slot: matchedMandatorySlot,
        title: notif.title,
        body: notif.body,
        tag: notif.tag
      };
    } else {
      // 2. Evaluate Dynamic 4-Hour Post-Wake Calculator ("on it calculato")
      if (state.activeSleep?.isSleeping && !force) {
        return NextResponse.json({
          success: true,
          skipped: true,
          reason: "User is currently sleeping. Wake alerts postponed.",
          istTime: timeStr
        });
      }

      if (wakeStatus.isDue || force) {
        const notif = getCalculatorWakeNotification(todayRecord, wakeStatus);
        targetAction = {
          type: "calculator",
          title: notif.title,
          body: notif.body,
          tag: notif.tag,
          milestoneHour: wakeStatus.currentMilestoneHour
        };
      } else {
        // Outside mandatory windows and calculator not yet due
        return NextResponse.json({
          success: true,
          skipped: true,
          reason: `No alert due at ${timeStr}. Next mandatory checkpoints: 7:00 AM, 12:30 PM, 5:30 PM, 9:00 PM IST. Next calculator milestone at ${wakeStatus.nextMilestoneTimeStr}.`,
          istTime: timeStr,
          mandatorySentToday: mandatorySent,
          wakeTime: wakeStatus.wakeTimeStr,
          nextCalculatorDueAt: wakeStatus.nextMilestoneTimeStr,
          elapsedHoursSinceWake: Math.round(wakeStatus.elapsedHours * 10) / 10
        });
      }
    }
  }

  if (!targetAction) {
    return NextResponse.json({
      success: true,
      skipped: true,
      reason: "No active notification due at this time.",
      istTime: timeStr
    });
  }

  // Dispatch Web Push directly to all device subscriptions
  const { sent, failed, invalidEndpoints } = await sendWebPushToSubscriptions(
    subscriptions,
    targetAction.title,
    targetAction.body
  );

  // Update records if sent
  if (sent > 0) {
    if (targetAction.type === "mandatory" && targetAction.slot) {
      if (!mandatorySent.includes(targetAction.slot)) {
        todayRecord.mandatoryRemindersSent = [...mandatorySent, targetAction.slot];
      }
    } else if (targetAction.type === "calculator") {
      const existingWakeSent = todayRecord.wakeRemindersSent || [];
      const milestone = targetAction.milestoneHour || 0;
      if (milestone > 0 && !existingWakeSent.includes(milestone)) {
        todayRecord.wakeRemindersSent = [...existingWakeSent, milestone];
      }
      todayRecord.lastWakeReminderSentAt = new Date().toISOString();
      todayRecord.wakeRemindersSentCount = (todayRecord.wakeRemindersSentCount || 0) + 1;
    }

    state.dailyRecords[dateStr] = todayRecord;
  }

  // Prune invalid endpoints
  if (invalidEndpoints.length > 0) {
    state.pushSubscriptions = subscriptions.filter((s) => !invalidEndpoints.includes(s.endpoint));
  }

  await saveStoredDocument(state, new Date().toISOString());

  return NextResponse.json({
    success: true,
    message: `Independent push alert sent (${targetAction.type === "mandatory" ? `Mandatory ${targetAction.slot}` : "Dynamic Wake Calculator"})`,
    sent,
    failed,
    actionType: targetAction.type,
    slot: targetAction.slot || "calculator",
    title: targetAction.title,
    body: targetAction.body,
    istTime: timeStr,
    mandatorySentToday: todayRecord.mandatoryRemindersSent
  });
}
