import { NextRequest, NextResponse } from "next/server";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { buildPendingReminderText, sendWebPushToSubscriptions } from "@/lib/pushServer";
import { getTodayDateString, createDefaultRecord } from "@/lib/storage";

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

  const doc = await getStoredDocument();
  if (!doc) {
    return NextResponse.json({ error: "No state initialized yet." }, { status: 404 });
  }

  const state = doc.state;
  const subscriptions = state.pushSubscriptions || [];

  if (subscriptions.length === 0) {
    return NextResponse.json({
      message: "No registered device push subscriptions found. Enable push on your device first."
    });
  }

  const todayStr = getTodayDateString();
  const todayRecord = state.dailyRecords[todayStr] || createDefaultRecord(todayStr);

  const { title, body, pendingList } = buildPendingReminderText(todayRecord);

  const { sent, failed, invalidEndpoints } = await sendWebPushToSubscriptions(
    subscriptions,
    title,
    body
  );

  if (invalidEndpoints.length > 0) {
    state.pushSubscriptions = subscriptions.filter(s => !invalidEndpoints.includes(s.endpoint));
    await saveStoredDocument(state, new Date().toISOString());
  }

  return NextResponse.json({
    success: true,
    message: "4-hour study reminders sent",
    sent,
    failed,
    title,
    body,
    pendingCount: pendingList.length
  });
}
