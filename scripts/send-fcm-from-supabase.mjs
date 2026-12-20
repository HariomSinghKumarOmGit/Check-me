/**
 * Sends Firebase Cloud Messaging (FCM HTTP v1) push notifications to devices
 * registered in Supabase (`fcm_tokens`), using study state from `tracker_state`.
 *
 * Zero external dependencies — uses built-in Node.js `crypto` and `fetch`.
 *
 * Required env vars:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   FIREBASE_SERVICE_ACCOUNT_JSON  (full JSON contents of Firebase service account key)
 *
 * Optional env vars:
 *   SLOT=auto|7am|1230pm|530pm|9pm|test
 *   FORCE=true|false
 */

import crypto from "node:crypto";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SA_RAW = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "";
const SLOT = (process.env.SLOT || "auto").toLowerCase();
const FORCE = String(process.env.FORCE || "false").toLowerCase() === "true";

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
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase GET ${path} failed (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function getISTNow(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(d);
  const m = {};
  for (const p of parts) m[p.type] = p.value;
  const rawHour = Number(m.hour || "0");
  return {
    dateStr: `${m.year}-${m.month}-${m.day}`,
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(m.minute || "0"),
    dayOfWeek: WEEKDAY_INDEX[m.weekday] ?? 0,
    iso: d.toISOString(),
  };
}

function buildMessage(slot, state, dateStr) {
  const rec = state?.dailyRecords?.[dateStr] || {};
  const isSleeping = Boolean(state?.activeSleep?.isSleeping);
  const alarmPrefs = state?.settings?.alarmPreferences || {};
  const quietDuringSleep = alarmPrefs.quietDuringSleep !== false;

  if (isSleeping && quietDuringSleep && !FORCE && slot !== "test") {
    return null;
  }

  const slotMap = {
    "7am": {
      title: "Morning Pulse (7:00 AM)",
      body: "Plan today's 100-pt allotment and start your first deep sitting!",
      alarmId: "half1-reset",
      alarmKind: "daily",
      channelId: "check_me_alarms",
    },
    "1230pm": {
      title: "Midday Check-in (12:30 PM)",
      body: "Review your first half progress and stay on track.",
      alarmId: "half1-check1",
      alarmKind: "daily",
      channelId: "check_me_alarms",
    },
    "530pm": {
      title: "Evening Focus (5:30 PM)",
      body: "Evening college 1h & deep sitting target check-in.",
      alarmId: "half2-reset",
      alarmKind: "daily",
      channelId: "check_me_alarms",
    },
    "9pm": {
      title: "Night Wrap-up (9:00 PM)",
      body: "Complete pending tasks to defend your streak today.",
      alarmId: "half2-check2",
      alarmKind: "daily",
      channelId: "check_me_alarms",
    },
    upload_log: {
      title: "I need to upload today",
      body: "Write your 1st log, 2nd log, what's in mind & pick what to post on.",
      alarmId: "",
      alarmKind: "upload_log",
      uploadKind: "upload_today",
      channelId: "check_me_upload_logs",
    },
    first_log: {
      title: "1st Log Check-in",
      body: "Capture what you worked on in your first half.",
      alarmId: "",
      alarmKind: "upload_log",
      uploadKind: "first_log",
      channelId: "check_me_upload_logs",
    },
    second_log: {
      title: "2nd Log & Pick Platforms",
      body: "Write your 2nd log, what's in mind & choose where to post.",
      alarmId: "",
      alarmKind: "upload_log",
      uploadKind: "second_log",
      channelId: "check_me_upload_logs",
    },
    automation_error: {
      title: "Something Went Wrong",
      body: "Check your Control Panel — a post failed or needs attention.",
      alarmId: "",
      alarmKind: "automation_error",
      channelId: "check_me_errors",
    },
    start_automation: {
      title: "Need to Start Automation",
      body: "Start your Chrome boxes or local runner so today's posts go out.",
      alarmId: "",
      alarmKind: "start_automation",
      channelId: "check_me_errors",
    },
    test: {
      title: "Check me Test Alert",
      body: "Supabase + GitHub Cron + Firebase Cloud Messaging is working!",
      alarmId: "half1-reset",
      alarmKind: "daily",
      channelId: "check_me_alarms",
    },
  };

  if (slotMap[slot]) {
    return slotMap[slot];
  }

  // Auto-detect unread automation errors first
  const autoAlerts = state?.automation?.alerts || [];
  const alertedIds = new Set(alarmPrefs?.automationAlerts?.alertedIds || []);
  const unreadErr = autoAlerts.find((a) => !a.read && !alertedIds.has(a.id));
  if (unreadErr && alarmPrefs?.automationAlerts?.alertOnErrors !== false) {
    return {
      title: `Something Went Wrong: ${unreadErr.title || "Automation Error"}`,
      body: unreadErr.message || "Open Control Panel to fix this issue.",
      alarmId: "",
      alarmKind: "automation_error",
      channelId: "check_me_errors",
    };
  }

  // Auto-detect based on current UTC clock formatted to IST via Intl.DateTimeFormat
  const { hour, minute, dayOfWeek } = getISTNow();
  const totalMins = hour * 60 + minute;

  if (totalMins >= 6 * 60 + 50 && totalMins <= 7 * 60 + 15) return slotMap["7am"];
  if (totalMins >= 12 * 60 + 20 && totalMins <= 12 * 60 + 45) return slotMap["1230pm"];
  if (totalMins >= 17 * 60 + 20 && totalMins <= 17 * 60 + 45) return slotMap["530pm"];
  if (totalMins >= 20 * 60 + 50 && totalMins <= 21 * 60 + 15) return slotMap["9pm"];

  // Check Upload & Log reminders from Supabase alarmPreferences (within 15 min window)
  const uploadRules = alarmPrefs?.uploadReminders || [];
  if (alarmPrefs?.categories?.upload_log?.enabled !== false) {
    for (const rule of uploadRules) {
      if (!rule?.enabled || !rule?.timeHHMM?.includes(":")) continue;
      if (Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length > 0 && !rule.daysOfWeek.includes(dayOfWeek)) {
        continue;
      }
      const [rh, rm] = rule.timeHHMM.split(":").map((n) => parseInt(n, 10));
      if (isNaN(rh) || isNaN(rm)) continue;
      const diff = totalMins - (rh * 60 + rm);
      if (diff >= 0 && diff <= 15) {
        return {
          title: rule.label || "I need to upload today",
          body: rule.message || "Write your 1st log, 2nd log & what's in mind.",
          alarmId: "",
          alarmKind: "upload_log",
          uploadKind: rule.kind || "upload_today",
          ruleId: rule.id || "",
          channelId: "check_me_upload_logs",
        };
      }
    }
  }

  // Also check customTimers from Supabase state (within 15 min window)
  const customTimers = state?.settings?.customTimers || [];
  for (const timer of customTimers) {
    if (!timer?.enabled || !timer?.timeHHMM?.includes(":")) continue;
    const [th, tm] = timer.timeHHMM.split(":").map((n) => parseInt(n, 10));
    if (isNaN(th) || isNaN(tm)) continue;
    const timerMins = th * 60 + tm;
    const diff = totalMins - timerMins;
    if (diff >= 0 && diff <= 15) {
      return {
        title: timer.label || "Check me Timer",
        body:
          timer.speakText ||
          (timer.mode === "buzz_3m"
            ? "Reset to work alarm (3m buzz)"
            : timer.mode === "buzz_30s"
            ? "Working check-in alarm (30s buzz)"
            : "Scheduled study reminder"),
        alarmId: "",
        customTimerId: timer.id,
        alarmKind: "custom",
        channelId: "check_me_alarms",
      };
    }
  }

  if (FORCE) {
    return {
      title: "Check me Reminder",
      body: rec.sleepEndTime
        ? `Stay consistent today! Wake logged: ${rec.sleepEndTime}`
        : "Keep your study streak going today!",
      alarmId: "half1-reset",
      alarmKind: "daily",
      channelId: "check_me_alarms",
    };
  }

  return null;
}

async function sendFcm(accessToken, projectId, token, msg) {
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
              channel_id: msg.channelId || "check_me_alarms",
              sound: "default",
            },
          },
          data: {
            alarmId: String(msg.alarmId || ""),
            alarmKind: String(msg.alarmKind || "daily"),
            uploadKind: String(msg.uploadKind || ""),
            ruleId: String(msg.ruleId || ""),
            customTimerId: String(msg.customTimerId || ""),
            source: "github_cron_supabase",
          },
        },
      }),
    }
  );

  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.log("Skipping: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured.");
    return;
  }
  if (!SA_RAW) {
    console.log("Skipping: FIREBASE_SERVICE_ACCOUNT_JSON not configured.");
    return;
  }

  const sa = JSON.parse(SA_RAW);
  const { dateStr } = getISTNow();

  const [stateRows, tokenRows] = await Promise.all([
    supabaseGet("tracker_state?id=eq.primary&select=state,updated_at&limit=1"),
    supabaseGet("fcm_tokens?select=token,platform"),
  ]);

  const state = stateRows?.[0]?.state || {};
  const tokens = (tokenRows || []).map((r) => r.token).filter(Boolean);

  console.log(`Loaded state (updated ${stateRows?.[0]?.updated_at || "never"}) and ${tokens.length} FCM token(s).`);

  if (tokens.length === 0) {
    console.log("No registered FCM device tokens found in Supabase fcm_tokens.");
    return;
  }

  const msg = buildMessage(SLOT, state, dateStr);
  if (!msg) {
    console.log(`No reminder due right now for slot="${SLOT}" (IST date=${dateStr}).`);
    return;
  }

  const accessToken = await getFirebaseAccessToken(sa);
  let sent = 0;
  let failed = 0;

  for (const token of tokens) {
    const result = await sendFcm(accessToken, sa.project_id, token, msg);
    if (result.ok) {
      sent++;
    } else {
      failed++;
      console.warn(`FCM send failed (${result.status}): ${result.text}`);
    }
  }

  console.log(`FCM push complete: sent=${sent}, failed=${failed}, title="${msg.title}"`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
