import { NextRequest, NextResponse } from "next/server";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { buildPendingReminderText, sendWebPushToSubscriptions } from "@/lib/pushServer";
import { getTodayDateString, createDefaultRecord } from "@/lib/storage";
import { getWake4HourStatus } from "@/lib/sleepSchedule";

const CRON_SECRET = process.env.CRON_SECRET || process.env.SYNC_PASSCODE || process.env.AUTH_SECRET;

function isAuthorized(request: NextRequest): boolean {
  if (!CRON_SECRET) {
    return true;
  }
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const cronSecretHeader = request.headers.get("x-cron-secret") || "";

  return token === CRON_SECRET || cronSecretHeader === CRON_SECRET;
}

export async function GET(request: NextRequest) {
  return handleReminderTrigger(request);
}

export async function POST(request: NextRequest) {
  return handleReminderTrigger(request);
}

async function handleReminderTrigger(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized. Valid CRON_SECRET required." }, { status: 401 });
  }

  // Parse force flag from query param or body
  let force = request.nextUrl.searchParams.get("force") === "true";
  if (!force && request.method === "POST") {
    try {
      const body = await request.clone().json().catch(() => ({}));
      if (body?.force) force = true;
    } catch {
      // ignore
    }
  }

  const doc = await getStoredDocument();
  if (!doc) {
    return NextResponse.json({ error: "No state initialized yet." }, { status: 404 });
  }

  const state = doc.state;
  const subscriptions = state.pushSubscriptions || [];

  if (subscriptions.length === 0) {
    return NextResponse.json({
      success: false,
      message: "No registered device push subscriptions found. Please enable notifications on your phone in Check me."
    });
  }

  // If user is currently sleeping, don't disturb unless explicitly forced
  if (state.activeSleep?.isSleeping && !force) {
    return NextResponse.json({
      success: true,
      skipped: true,
      reason: "User is currently sleeping. Notification skipped to avoid disruption."
    });
  }

  const todayStr = getTodayDateString();
  const todayRecord = state.dailyRecords[todayStr] || createDefaultRecord(todayStr);

  // Calculate 4-hour wake interval status
  const wakeStatus = getWake4HourStatus(todayRecord, new Date());

  // If not forced and not due yet, return schedule information
  if (!force && !wakeStatus.isDue) {
    if (wakeStatus.elapsedHours < 3.8) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: `Wake time was ${wakeStatus.wakeTimeStr}. First 4-hour alert is scheduled at ${wakeStatus.nextMilestoneTimeStr}.`,
        wakeTime: wakeStatus.wakeTimeStr,
        nextDueAt: wakeStatus.nextMilestoneTimeStr,
        elapsedHours: Math.round(wakeStatus.elapsedHours * 10) / 10
      });
    }

    return NextResponse.json({
      success: true,
      skipped: true,
      reason: `Alert for ${wakeStatus.currentMilestoneHour}h after wake was already sent. Next 4-hour alert is at ${wakeStatus.nextMilestoneTimeStr}.`,
      wakeTime: wakeStatus.wakeTimeStr,
      currentMilestone: wakeStatus.currentMilestoneHour,
      nextDueAt: wakeStatus.nextMilestoneTimeStr,
      elapsedHours: Math.round(wakeStatus.elapsedHours * 10) / 10
    });
  }

  // Build the reminder message
  const { title, body, pendingList } = buildPendingReminderText(todayRecord);

  // Add 4-hour wake indicator if triggered by milestone
  const milestoneLabel = wakeStatus.currentMilestoneHour > 0
    ? `⏰ ${wakeStatus.currentMilestoneHour}h Wake Reminder`
    : `⏰ 4-Hour Wake Reminder`;

  const pushTitle = force ? title : `${milestoneLabel} • ${title}`;

  const { sent, failed, invalidEndpoints } = await sendWebPushToSubscriptions(
    subscriptions,
    pushTitle,
    body
  );

  // If sent, mark the milestone as sent for today so we don't repeat it
  if (sent > 0) {
    if (wakeStatus.currentMilestoneHour > 0) {
      const existingSent = todayRecord.wakeRemindersSent || [];
      if (!existingSent.includes(wakeStatus.currentMilestoneHour)) {
        todayRecord.wakeRemindersSent = [...existingSent, wakeStatus.currentMilestoneHour];
      }
    }
    todayRecord.lastWakeReminderSentAt = new Date().toISOString();
    todayRecord.wakeRemindersSentCount = (todayRecord.wakeRemindersSentCount || 0) + 1;
    state.dailyRecords[todayStr] = todayRecord;
  }

  if (invalidEndpoints.length > 0) {
    state.pushSubscriptions = subscriptions.filter((s) => !invalidEndpoints.includes(s.endpoint));
  }

  await saveStoredDocument(state, new Date().toISOString());

  return NextResponse.json({
    success: true,
    message: "4-hour wake reminder dispatched directly to device(s)",
    sent,
    failed,
    title: pushTitle,
    body,
    milestoneHour: wakeStatus.currentMilestoneHour,
    wakeTime: wakeStatus.wakeTimeStr,
    nextDueAt: wakeStatus.nextMilestoneTimeStr,
    pendingCount: pendingList.length
  });
}
