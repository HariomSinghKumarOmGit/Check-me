import { NextRequest, NextResponse } from "next/server";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { sendWebPushToSubscriptions } from "@/lib/pushServer";
import { createDefaultRecord } from "@/lib/storage";
import { getISTNow } from "@/lib/dateUtils";
import { calculateDayHalves } from "@/lib/sleepSchedule";

const CRON_SECRET = process.env.CRON_SECRET || process.env.SYNC_PASSCODE || process.env.AUTH_SECRET;

function isAuthorized(request: NextRequest): boolean {
  if (!CRON_SECRET) return true;
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const cronSecretHeader = request.headers.get("x-cron-secret") || "";
  return token === CRON_SECRET || cronSecretHeader === CRON_SECRET;
}

export async function GET(request: NextRequest) {
  return handleHalfDayTrigger(request);
}

export async function POST(request: NextRequest) {
  return handleHalfDayTrigger(request);
}

async function handleHalfDayTrigger(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const doc = await getStoredDocument();
  if (!doc) {
    return NextResponse.json({ error: "No state initialized yet" }, { status: 404 });
  }

  const state = doc.state;
  const subscriptions = state.pushSubscriptions || [];

  const todayStr = getISTNow().dateStr;
  const record = state.dailyRecords[todayStr] || createDefaultRecord(todayStr, state.settings?.startDate);

  const calc = calculateDayHalves(record.sleepStartTime, record.sleepEndTime, todayStr);

  // If already logged, don't spam
  if (record.firstHalfLog || record.syllabusNotes) {
    return NextResponse.json({
      success: true,
      message: "First half already logged today. No alert needed.",
      halfTime: calc.halfTimeStr
    });
  }

  if (subscriptions.length === 0) {
    return NextResponse.json({
      message: "No device push subscriptions found to deliver notification.",
      halfTime: calc.halfTimeStr
    });
  }

  const title = "⏰ Check me: Midday Check-in";
  const body = "Time for your midday review! Tap to log your accomplishments.";

  const { sent, failed, invalidEndpoints } = await sendWebPushToSubscriptions(
    subscriptions,
    title,
    body
  );

  record.firstHalfNotified = true;
  if (invalidEndpoints.length > 0) {
    state.pushSubscriptions = subscriptions.filter(s => !invalidEndpoints.includes(s.endpoint));
  }
  await saveStoredDocument(state, new Date().toISOString());

  return NextResponse.json({
    success: true,
    sent,
    failed,
    halfTime: calc.halfTimeStr,
    title,
    body
  });
}
