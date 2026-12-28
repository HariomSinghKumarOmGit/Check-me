/**
 * Isolated Check me Cloud Notifier (FCM HTTP v1 via Supabase + GitHub Actions)
 *
 * - Runs completely on GitHub Actions (every 15 min + exact IST daily checkpoints).
 * - Zero external dependencies — built-in Node.js `crypto` and `fetch` only.
 * - Zero Mac dependency — your local runner can stay killed permanently.
 * - Reads in-app Phone Push Control settings from Supabase `tracker_state`:
 *     state.settings.alarmPreferences.phonePush
 */

import crypto from "node:crypto";
import { getISTNow, getNotifierEnv, getPhonePushConfig, isInQuietHours, parseHHMM } from "./config.mjs";

const ENV = getNotifierEnv();

function base64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getFirebaseAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );

  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  signer.end();
  const signature = base64Url(signer.sign(sa.private_key));
  const jwt = `${header}.${claim}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!res.ok) {
    throw new Error(`OAuth token error (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

async function supabaseGet(path) {
  const res = await fetch(`${ENV.supabaseUrl}/rest/v1/${path}`, {
    headers: {
      apikey: ENV.supabaseKey,
      Authorization: `Bearer ${ENV.supabaseKey}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase GET ${path} failed (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

async function supabaseDeleteToken(token) {
  const res = await fetch(
    `${ENV.supabaseUrl}/rest/v1/fcm_tokens?token=eq.${encodeURIComponent(token)}`,
    {
      method: "DELETE",
      headers: {
        apikey: ENV.supabaseKey,
        Authorization: `Bearer ${ENV.supabaseKey}`,
      },
    }
  );
  if (!res.ok) {
    console.warn(`[notifier] Failed to prune stale token (${res.status})`);
  } else {
    console.log(`[notifier] Pruned unregistered FCM token (${token.slice(0, 12)}...).`);
  }
}

async function supabasePatchState(passcode, state) {
  const res = await fetch(`${ENV.supabaseUrl}/rest/v1/tracker_state`, {
    method: "POST",
    headers: {
      apikey: ENV.supabaseKey,
      Authorization: `Bearer ${ENV.supabaseKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      id: "primary",
      passcode: passcode || "TRACKER-2026",
      state,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    console.warn(`Supabase state write-back failed (${res.status}): ${await res.text()}`);
    return false;
  }
  return true;
}

function buildDueMessages(slot, state, dateStr, nowMs) {
  state.dailyRecords = state.dailyRecords || {};
  const rec = state.dailyRecords[dateStr] || {};
  const isSleeping = Boolean(state?.activeSleep?.isSleeping);
  const alarmPrefs = state?.settings?.alarmPreferences || {};
  const quietDuringSleep = alarmPrefs.quietDuringSleep !== false;
  const phonePush = getPhonePushConfig(state);
  const { hour, minute, dayOfWeek } = getISTNow(new Date(nowMs));
  const totalMins = hour * 60 + minute;

  // Respect master phone push toggle unless explicitly forced via test/manual dispatch
  if (!phonePush.enabled && !ENV.force && slot !== "test") {
    console.log("Skipped: phonePush.enabled is false in Supabase settings.");
    return [];
  }

  // Respect sleep mode
  if (isSleeping && quietDuringSleep && !ENV.force && slot !== "test") {
    console.log("Skipped: user is sleeping and quietDuringSleep is enabled.");
    return [];
  }

  // Respect quiet hours
  if (
    phonePush.quietHoursEnabled &&
    !ENV.force &&
    slot !== "test" &&
    isInQuietHours(totalMins, phonePush.quietHoursStartHHMM, phonePush.quietHoursEndHHMM)
  ) {
    console.log(
      `Skipped: inside quiet hours (${phonePush.quietHoursStartHHMM}-${phonePush.quietHoursEndHHMM} IST).`
    );
    return [];
  }

  // Respect global cooldown for auto cron runs
  if (slot === "auto" && !ENV.force && phonePush.cooldownMinutes > 0 && phonePush.lastSentAt) {
    const elapsedMin = (nowMs - Date.parse(phonePush.lastSentAt)) / 60000;
    if (!Number.isNaN(elapsedMin) && elapsedMin >= 0 && elapsedMin < phonePush.cooldownMinutes) {
      console.log(
        `Skipped: cooldown active (${elapsedMin.toFixed(1)}m < ${phonePush.cooldownMinutes}m).`
      );
      return [];
    }
  }

  const slotMap = {
    "7am": {
      title: "Morning Pulse (7:00 AM)",
      body: "Plan today's 100-pt allotment and start your first deep sitting!",
      alarmId: "half1-reset",
      alarmKind: "daily",
      channelId: "check_me_alarms_v2",
      sound: "check_me_alarm",
      mandatorySlot: "7am",
    },
    "1230pm": {
      title: "Midday Check-in (12:30 PM)",
      body: "Review your first half progress and stay on track.",
      alarmId: "half1-check1",
      alarmKind: "daily",
      channelId: "check_me_alarms_v2",
      sound: "check_me_alarm",
      mandatorySlot: "1230pm",
    },
    "530pm": {
      title: "Evening Focus (5:30 PM)",
      body: "Evening college 1h & deep sitting target check-in.",
      alarmId: "half2-reset",
      alarmKind: "daily",
      channelId: "check_me_alarms_v2",
      sound: "check_me_alarm",
      mandatorySlot: "530pm",
    },
    "9pm": {
      title: "Night Wrap-up (9:00 PM)",
      body: "Complete pending tasks to defend your streak today.",
      alarmId: "half2-check2",
      alarmKind: "daily",
      channelId: "check_me_alarms_v2",
      sound: "check_me_alarm",
      mandatorySlot: "9pm",
    },
    work_checkin: {
      title: "Are you working?",
      body: "Quick focus check-in — tap Working, Not working, or Snooze 15m.",
      alarmId: "half1-check1",
      alarmKind: "work_checkin",
      channelId: "check_me_alarms_v2",
      sound: "check_me_alarm",
      quickActions: phonePush.quickActionsEnabled,
    },
    upload_log: {
      title: "I need to upload today",
      body: "Write your 1st log, 2nd log, what's in mind & pick what to post on.",
      alarmId: "",
      alarmKind: "upload_log",
      uploadKind: "upload_today",
      channelId: "check_me_upload_logs_v2",
      sound: "check_me_upload",
    },
    first_log: {
      title: "1st Log Check-in",
      body: "Capture what you worked on in your first half.",
      alarmId: "",
      alarmKind: "upload_log",
      uploadKind: "first_log",
      channelId: "check_me_upload_logs_v2",
      sound: "check_me_upload",
    },
    second_log: {
      title: "2nd Log & Pick Platforms",
      body: "Write your 2nd log, what's in mind & choose where to post.",
      alarmId: "",
      alarmKind: "upload_log",
      uploadKind: "second_log",
      channelId: "check_me_upload_logs_v2",
      sound: "check_me_upload",
    },
    automation_error: {
      title: "Something Went Wrong",
      body: "Check your Control Panel — a post failed or needs attention.",
      alarmId: "",
      alarmKind: "automation_error",
      channelId: "check_me_errors_v2",
      sound: "check_me_error",
    },
    start_automation: {
      title: "Need to Start Automation",
      body: "Start your Chrome boxes or local runner so today's posts go out.",
      alarmId: "",
      alarmKind: "start_automation",
      channelId: "check_me_errors_v2",
      sound: "check_me_error",
    },
    test: {
      title: "Check me Phone Push Test",
      body: "Isolated GitHub Actions notifier → Firebase Cloud Messaging is working!",
      alarmId: "half1-reset",
      alarmKind: "work_checkin",
      channelId: "check_me_alarms_v2",
      sound: "check_me_alarm",
      quickActions: phonePush.quickActionsEnabled,
    },
  };

  if (slotMap[slot]) {
    return [slotMap[slot]];
  }

  const messages = [];
  const mandatorySent = new Set(rec.mandatoryRemindersSent || []);
  const uploadTriggeredToday = new Set(rec.uploadRemindersTriggeredToday || []);
  const customTimersTriggeredToday = new Set(rec.customTimersTriggeredToday || []);
  const alertedIds = new Set(alarmPrefs?.automationAlerts?.alertedIds || []);

  // 1. Unread automation errors (non-blocking)
  const autoAlerts = state?.automation?.alerts || [];
  const unreadErr = autoAlerts.find((a) => a?.id && !a.read && !alertedIds.has(a.id));
  if (
    unreadErr &&
    alarmPrefs?.categories?.automation_error?.enabled !== false &&
    alarmPrefs?.automationAlerts?.enabled !== false &&
    alarmPrefs?.automationAlerts?.alertOnErrors !== false
  ) {
    messages.push({
      title: `Something Went Wrong: ${unreadErr.title || "Automation Error"}`,
      body: unreadErr.message || "Open Control Panel to fix this issue.",
      alarmId: "",
      alarmKind: "automation_error",
      channelId: "check_me_errors_v2",
      sound: "check_me_error",
      alertId: unreadErr.id,
    });
  }

  // 2. Daily IST checkpoints (deduplicated)
  const checkpoints = [
    { key: "7am", start: 6 * 60 + 50, end: 7 * 60 + 25 },
    { key: "1230pm", start: 12 * 60 + 20, end: 12 * 60 + 55 },
    { key: "530pm", start: 17 * 60 + 20, end: 17 * 60 + 55 },
    { key: "9pm", start: 20 * 60 + 50, end: 21 * 60 + 25 },
  ];

  if (alarmPrefs?.categories?.daily?.enabled !== false) {
    for (const cp of checkpoints) {
      if (totalMins >= cp.start && totalMins <= cp.end) {
        if (ENV.force || !mandatorySent.has(cp.key)) {
          messages.push(slotMap[cp.key]);
        }
      }
    }
  }

  // 3. Upload & Log reminders (20-min window, deduplicated)
  const uploadRules = alarmPrefs?.uploadReminders || [];
  if (alarmPrefs?.categories?.upload_log?.enabled !== false) {
    for (const rule of uploadRules) {
      if (!rule?.enabled || !rule?.timeHHMM?.includes(":")) continue;
      if (!ENV.force && (rule.lastTriggeredDate === dateStr || uploadTriggeredToday.has(rule.id))) {
        continue;
      }
      if (
        Array.isArray(rule.daysOfWeek) &&
        rule.daysOfWeek.length > 0 &&
        !rule.daysOfWeek.includes(dayOfWeek)
      ) {
        continue;
      }
      const ruleMins = parseHHMM(rule.timeHHMM);
      if (ruleMins === null) continue;
      const diff = totalMins - ruleMins;
      if (diff >= 0 && diff <= 20) {
        messages.push({
          title: rule.label || "I need to upload today",
          body: rule.message || "Write your 1st log, 2nd log & what's in mind.",
          alarmId: "",
          alarmKind: "upload_log",
          uploadKind: rule.kind || "upload_today",
          ruleId: rule.id || "",
          channelId: "check_me_upload_logs_v2",
          sound: "check_me_upload",
        });
      }
    }
  }

  // 4. Custom timers (20-min window, deduplicated)
  if (alarmPrefs?.categories?.custom?.enabled !== false) {
    const customTimers = state?.settings?.customTimers || [];
    for (const timer of customTimers) {
      if (!timer?.enabled || !timer?.timeHHMM?.includes(":")) continue;
      if (!ENV.force && customTimersTriggeredToday.has(timer.id)) continue;
      const timerMins = parseHHMM(timer.timeHHMM);
      if (timerMins === null) continue;
      const diff = totalMins - timerMins;
      if (diff >= 0 && diff <= 20) {
        messages.push({
          title: timer.label || "Check me Timer",
          body:
            timer.speakText ||
            (timer.mode === "buzz_3m"
              ? "Reset to work alarm (3m buzz)"
              : timer.mode === "buzz_30s"
              ? "Are you working? Quick check-in"
              : "Scheduled study reminder"),
          alarmId: "",
          customTimerId: timer.id,
          alarmKind: "custom",
          channelId: "check_me_alarms_v2",
          sound: "check_me_alarm",
        });
      }
    }
  }

  // 5. Fallback cloud work check-in pulse (every >=15m on GitHub cron; exact 5m runs on Android AlarmManager)
  if (messages.length === 0 && phonePush.workCheckinEnabled) {
    const startMins = parseHHMM(phonePush.workCheckinStartHHMM);
    const endMins = parseHHMM(phonePush.workCheckinEndHHMM);
    const inActiveWindow =
      startMins === null || endMins === null
        ? true
        : startMins < endMins
        ? totalMins >= startMins && totalMins <= endMins
        : totalMins >= startMins || totalMins <= endMins;

    // Only send cloud fallback if interval >= 15 min OR user hasn't received one in >= 14 min
    const minCloudInterval = Math.max(15, phonePush.workCheckinIntervalMinutes);
    const lastSentMs = phonePush.lastWorkCheckinSentAt ? Date.parse(phonePush.lastWorkCheckinSentAt) : 0;
    const elapsedMin = lastSentMs ? (nowMs - lastSentMs) / 60000 : Infinity;

    if (inActiveWindow && (ENV.force || elapsedMin >= minCloudInterval - 1)) {
      messages.push({
        ...slotMap.work_checkin,
        body: `Check-in (${phonePush.workCheckinIntervalMinutes}m mode) — are you working right now?`,
      });
    }
  }

  if (messages.length === 0 && ENV.force) {
    messages.push({
      title: "Check me Reminder",
      body: rec.sleepEndTime
        ? `Stay consistent today! Wake logged: ${rec.sleepEndTime}`
        : "Keep your study streak going today!",
      alarmId: "half1-reset",
      alarmKind: "daily",
      channelId: "check_me_alarms_v2",
      sound: "check_me_alarm",
    });
  }

  return messages;
}

async function sendFcm(accessToken, projectId, token, msg, phonePush) {
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          notification: {
            title: msg.title,
            body: msg.body,
          },
          android: {
            priority: "high",
            notification: {
              channel_id: msg.channelId || "check_me_alarms_v2",
              sound: msg.sound || "check_me_alarm",
            },
          },
          data: {
            alarmId: String(msg.alarmId || ""),
            alarmKind: String(msg.alarmKind || "daily"),
            uploadKind: String(msg.uploadKind || ""),
            ruleId: String(msg.ruleId || ""),
            customTimerId: String(msg.customTimerId || ""),
            pushOnlyMode: String(Boolean(phonePush.pushOnlyMode)),
            quickActions: String(Boolean(msg.quickActions ?? phonePush.quickActionsEnabled)),
            snoozeMinutes: String(phonePush.snoozeMinutes || 15),
            source: "github_notifier_isolated",
          },
        },
      }),
    }
  );

  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}

function markMessageSent(state, dateStr, msg, sentIso) {
  state.dailyRecords = state.dailyRecords || {};
  const rec = state.dailyRecords[dateStr] || {};
  state.settings = state.settings || {};
  state.settings.alarmPreferences = state.settings.alarmPreferences || {};
  const alarmPrefs = state.settings.alarmPreferences;
  alarmPrefs.phonePush = alarmPrefs.phonePush || {};

  alarmPrefs.phonePush.lastSentAt = sentIso;
  alarmPrefs.phonePush.lastStatusMessage = `Sent "${msg.title}"`;

  if (msg.alarmKind === "work_checkin") {
    alarmPrefs.phonePush.lastWorkCheckinSentAt = sentIso;
  } else if (msg.mandatorySlot) {
    const sent = new Set(rec.mandatoryRemindersSent || []);
    sent.add(msg.mandatorySlot);
    rec.mandatoryRemindersSent = [...sent];
  } else if (msg.alarmKind === "upload_log" && msg.ruleId) {
    const triggered = new Set(rec.uploadRemindersTriggeredToday || []);
    triggered.add(msg.ruleId);
    rec.uploadRemindersTriggeredToday = [...triggered];
    if (Array.isArray(alarmPrefs.uploadReminders)) {
      alarmPrefs.uploadReminders = alarmPrefs.uploadReminders.map((r) =>
        r?.id === msg.ruleId ? { ...r, lastTriggeredDate: dateStr } : r
      );
    }
  } else if (msg.alarmKind === "custom" && msg.customTimerId) {
    const triggered = new Set(rec.customTimersTriggeredToday || []);
    triggered.add(msg.customTimerId);
    rec.customTimersTriggeredToday = [...triggered];
  } else if (msg.alarmKind === "automation_error" && msg.alertId) {
    alarmPrefs.automationAlerts = alarmPrefs.automationAlerts || {};
    const alerted = new Set(alarmPrefs.automationAlerts.alertedIds || []);
    alerted.add(msg.alertId);
    alarmPrefs.automationAlerts.alertedIds = [...alerted].slice(-100);
  }

  state.dailyRecords[dateStr] = rec;
}

async function main() {
  if (!ENV.supabaseUrl || !ENV.supabaseKey) {
    console.log("Skipping: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured.");
    return;
  }
  if (!ENV.firebaseServiceAccountRaw && !ENV.dryRun) {
    console.log("Skipping: FIREBASE_SERVICE_ACCOUNT_JSON not configured.");
    return;
  }

  const nowMs = Date.now();
  const { dateStr, hour, minute, iso } = getISTNow(new Date(nowMs));
  const istClock = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} IST`;

  const [stateRows, tokenRows] = await Promise.all([
    supabaseGet("tracker_state?id=eq.primary&select=state,passcode,updated_at&limit=1"),
    supabaseGet("fcm_tokens?select=token,platform"),
  ]);

  const state = stateRows?.[0]?.state || {};
  const passcode = stateRows?.[0]?.passcode || "TRACKER-2026";
  const tokens = (tokenRows || []).map((r) => r.token).filter(Boolean);
  const phonePush = getPhonePushConfig(state);

  console.log(
    `[notifier] Loaded state (updated ${stateRows?.[0]?.updated_at || "never"}, ${istClock}), ${tokens.length} FCM token(s), pushEnabled=${phonePush.enabled}, pushOnly=${phonePush.pushOnlyMode}.`
  );

  const messages = buildDueMessages(ENV.slot, state, dateStr, nowMs);
  if (messages.length === 0) {
    console.log(`[notifier] No reminder due for slot="${ENV.slot}" (IST ${dateStr} ${istClock}).`);
    return;
  }

  if (ENV.dryRun) {
    for (const msg of messages) {
      console.log(`[DRY RUN] Would send "${msg.title}" (${msg.alarmKind}) -> ${msg.body}`);
    }
    return;
  }

  if (tokens.length === 0) {
    console.log("[notifier] No registered FCM device tokens found in Supabase fcm_tokens.");
    return;
  }

  const sa = JSON.parse(ENV.firebaseServiceAccountRaw);
  const accessToken = await getFirebaseAccessToken(sa);
  let totalSent = 0;
  let totalFailed = 0;
  let stateDirty = false;

  for (const msg of messages) {
    let msgSent = 0;
    let msgFailed = 0;
    for (const token of tokens) {
      const result = await sendFcm(accessToken, sa.project_id, token, msg, phonePush);
      if (result.ok) {
        msgSent++;
        totalSent++;
      } else {
        msgFailed++;
        totalFailed++;
        console.warn(`[notifier] FCM send failed (${result.status}): ${result.text}`);
        // Auto-remove permanently invalid/uninstalled device tokens from Supabase
        if (
          result.status === 404 ||
          result.text.includes("UNREGISTERED") ||
          result.text.includes("Requested entity was not found")
        ) {
          await supabaseDeleteToken(token).catch(() => {});
        }
      }
    }
    if (msgSent > 0 && ENV.slot !== "test") {
      markMessageSent(state, dateStr, msg, iso);
      stateDirty = true;
    }
    console.log(`[notifier] Dispatched "${msg.title}" (${msg.alarmKind}): sent=${msgSent}, failed=${msgFailed}`);
  }

  if (stateDirty) {
    const saved = await supabasePatchState(passcode, state);
    console.log(`[notifier] Supabase state & dedupe markers saved: ${saved}`);
  }

  console.log(`[notifier] Complete: messages=${messages.length}, sent=${totalSent}, failed=${totalFailed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
