import { NextRequest, NextResponse } from "next/server";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { sendWebPushToSubscriptions } from "@/lib/pushServer";
import { createDefaultRecord, createInitialState } from "@/lib/storage";
import { getISTNow } from "@/lib/dateUtils";
import { calculateSixDailyAlarms, DailyAlarmSlot, getWake4HourStatus } from "@/lib/sleepSchedule";
import {
  getMandatorySlotNotification,
  getCalculatorWakeNotification,
  MandatoryPushSlot
} from "@/data/pushNotificationsPlan";
import { isDayAllowed, mergeAlarmPreferences, UPLOAD_REMINDER_META } from "@/lib/alarmDefaults";
import { UploadReminderRule } from "@/types/tracker";

const CRON_SECRET = process.env.CRON_SECRET || process.env.SYNC_PASSCODE || process.env.AUTH_SECRET;
const SYNC_PASSCODE = process.env.SYNC_PASSCODE || process.env.AUTH_SECRET;

function isAuthorized(request: NextRequest): boolean {
  if (!CRON_SECRET && !SYNC_PASSCODE) {
    return true;
  }
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const cronSecretHeader = request.headers.get("x-cron-secret") || "";
  const syncPasscodeHeader = request.headers.get("x-sync-passcode") || "";
  const querySecret = request.nextUrl.searchParams.get("secret") || "";
  const userAgent = request.headers.get("user-agent") || "";
  const isVercelCron = userAgent.toLowerCase().includes("vercel-cron");

  return (
    (CRON_SECRET && (token === CRON_SECRET || cronSecretHeader === CRON_SECRET || querySecret === CRON_SECRET)) ||
    (SYNC_PASSCODE && syncPasscodeHeader === SYNC_PASSCODE) ||
    isVercelCron
  );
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

  const todayRecord = state.dailyRecords[dateStr] || createDefaultRecord(dateStr, state.settings?.startDate);
  const mandatorySent = todayRecord.mandatoryRemindersSent || [];
  const wakeStatus = getWake4HourStatus(todayRecord, new Date());

  // Determine which notification to dispatch
  let targetAction: {
    type: "alarm" | "mandatory" | "calculator" | "upload_log" | "automation_error" | "start_automation";
    slot?: MandatoryPushSlot;
    alarm?: DailyAlarmSlot;
    uploadRule?: UploadReminderRule;
    alertId?: string;
    title: string;
    body: string;
    tag: string;
    milestoneHour?: number;
  } | null = null;

  const alarmPrefs = mergeAlarmPreferences(state.settings?.alarmPreferences);
  const reqSlotStr = String(requestedSlot || "auto");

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
  } else if (reqSlotStr === "upload_log") {
    const meta = UPLOAD_REMINDER_META.upload_today;
    targetAction = {
      type: "upload_log",
      title: meta.label,
      body: meta.defaultMessage,
      tag: `upload-log-${dateStr}-${Date.now()}`
    };
  } else if (reqSlotStr === "automation_error") {
    targetAction = {
      type: "automation_error",
      title: "Something Went Wrong",
      body: "An automation post failed or Chrome needs attention. Tap to open Control Panel.",
      tag: `automation-error-${dateStr}-${Date.now()}`
    };
  } else if (reqSlotStr === "start_automation") {
    targetAction = {
      type: "start_automation",
      title: "Need to Start Automation",
      body: "Start your Chrome boxes or local runner so today's posts go out on time.",
      tag: `start-automation-${dateStr}-${Date.now()}`
    };
  } else {
    // "auto" mode: check errors -> 6 dynamic daily alarms -> upload/log reminders
    if (state.activeSleep?.isSleeping && alarmPrefs.quietDuringSleep && !force) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "User is currently sleeping. Daily alarms postponed.",
        istTime: timeStr
      });
    }

    const alertedIds = new Set(alarmPrefs.automationAlerts.alertedIds || []);
    const unreadErr = (state.automation?.alerts || []).find(
      (a) => !a.read && !alertedIds.has(a.id)
    );
    if (unreadErr && alarmPrefs.automationAlerts.enabled && alarmPrefs.automationAlerts.alertOnErrors) {
      targetAction = {
        type: "automation_error",
        alertId: unreadErr.id,
        title: `Something Went Wrong: ${unreadErr.title}`,
        body: unreadErr.message || "Open Control Panel to fix this automation error.",
        tag: `automation-error-${unreadErr.id}`
      };
    }

    const alarmsTriggered = todayRecord.alarmsTriggeredToday || [];
    const alarms = calculateSixDailyAlarms(
      todayRecord.sleepStartTime,
      todayRecord.sleepEndTime,
      dateStr,
      new Date()
    );

    const dueAlarm = alarmPrefs.categories.daily.enabled
      ? force
        ? alarms.find((a) => !alarmsTriggered.includes(a.id)) || alarms[0]
        : alarms.find((a) => a.isDue && !alarmsTriggered.includes(a.id))
      : undefined;

    if (!targetAction && dueAlarm) {
      targetAction = {
        type: "alarm",
        alarm: dueAlarm,
        title: dueAlarm.title,
        body: dueAlarm.body,
        tag: `alarm-${dueAlarm.id}-${dateStr}`
      };
    }

    if (!targetAction && alarmPrefs.categories.upload_log.enabled) {
      const nowISTDate = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      const totalMins = hour * 60 + minute;
      const triggeredRules = todayRecord.uploadRemindersTriggeredToday || [];
      const dueRule = alarmPrefs.uploadReminders.find((rule) => {
        if (!rule.enabled || rule.lastTriggeredDate === dateStr || triggeredRules.includes(rule.id)) {
          return false;
        }
        if (!isDayAllowed(rule.daysOfWeek, nowISTDate)) return false;
        const [rh, rm] = (rule.timeHHMM || "").split(":").map((n) => parseInt(n, 10));
        if (isNaN(rh) || isNaN(rm)) return false;
        const diff = totalMins - (rh * 60 + rm);
        return diff >= 0 && diff <= 20;
      });
      if (dueRule) {
        const meta = UPLOAD_REMINDER_META[dueRule.kind];
        targetAction = {
          type: "upload_log",
          uploadRule: dueRule,
          title: dueRule.label || meta.label,
          body: dueRule.message || meta.defaultMessage,
          tag: `upload-log-${dueRule.id}-${dateStr}`
        };
      }
    }

    if (!targetAction) {
      const nextAlarm = alarms.find((a) => !a.isPast);
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: `No alarm due at ${timeStr}. ${
          nextAlarm
            ? `Next alarm: ${nextAlarm.label} at ${nextAlarm.scheduledTimeStr}.`
            : "All 6 daily alarms completed for today."
        }`,
        istTime: timeStr,
        alarmsTriggeredToday: alarmsTriggered
      });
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
  const extraPayload =
    targetAction.type === "alarm" && targetAction.alarm
      ? {
          isAlarm: true,
          alarmKind: "daily",
          alarmSlot: targetAction.alarm.id,
          requireInteraction: true,
          tag: targetAction.tag,
          actions:
            targetAction.alarm.type === "checkin"
              ? [
                  { action: "working", title: "Yes, Working" },
                  { action: "not_working", title: "Not Working" }
                ]
              : [{ action: "dismiss", title: "Dismiss & Start Working" }]
        }
      : targetAction.type === "upload_log"
      ? {
          isAlarm: true,
          alarmKind: "upload_log",
          uploadKind: targetAction.uploadRule?.kind || "upload_today",
          ruleId: targetAction.uploadRule?.id,
          requireInteraction: true,
          tag: targetAction.tag,
          actions: [
            { action: "write_logs", title: "Write Logs" },
            { action: "dismiss", title: "Later" }
          ]
        }
      : targetAction.type === "automation_error" || targetAction.type === "start_automation"
      ? {
          isAlarm: true,
          alarmKind: targetAction.type,
          requireInteraction: true,
          tag: targetAction.tag,
          actions: [
            { action: "open_panel", title: "Open Panel" },
            { action: "dismiss", title: "Dismiss" }
          ]
        }
      : { tag: targetAction.tag };

  const { sent, failed, invalidEndpoints } = await sendWebPushToSubscriptions(
    subscriptions,
    targetAction.title,
    targetAction.body,
    extraPayload
  );

  // Update records if sent
  if (sent > 0) {
    if (targetAction.type === "alarm" && targetAction.alarm) {
      const existingAlarms = todayRecord.alarmsTriggeredToday || [];
      if (!existingAlarms.includes(targetAction.alarm.id)) {
        todayRecord.alarmsTriggeredToday = [...existingAlarms, targetAction.alarm.id];
      }
    } else if (targetAction.type === "mandatory" && targetAction.slot) {
      if (!mandatorySent.includes(targetAction.slot)) {
        todayRecord.mandatoryRemindersSent = [...mandatorySent, targetAction.slot];
      }
    } else if (targetAction.type === "upload_log" && targetAction.uploadRule) {
      const existingTriggered = todayRecord.uploadRemindersTriggeredToday || [];
      if (!existingTriggered.includes(targetAction.uploadRule.id)) {
        todayRecord.uploadRemindersTriggeredToday = [...existingTriggered, targetAction.uploadRule.id];
      }
      state.settings.alarmPreferences = {
        ...alarmPrefs,
        uploadReminders: alarmPrefs.uploadReminders.map((r) =>
          r.id === targetAction!.uploadRule!.id ? { ...r, lastTriggeredDate: dateStr } : r
        )
      };
    } else if (targetAction.type === "automation_error" && targetAction.alertId) {
      state.settings.alarmPreferences = {
        ...alarmPrefs,
        automationAlerts: {
          ...alarmPrefs.automationAlerts,
          alertedIds: [...(alarmPrefs.automationAlerts.alertedIds || []), targetAction.alertId].slice(-100)
        }
      };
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
    message: `Independent push alert sent (${
      targetAction.type === "alarm" && targetAction.alarm
        ? `6-Alarm: ${targetAction.alarm.label}`
        : targetAction.type === "mandatory"
        ? `Mandatory ${targetAction.slot}`
        : "Dynamic Wake Calculator"
    })`,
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
