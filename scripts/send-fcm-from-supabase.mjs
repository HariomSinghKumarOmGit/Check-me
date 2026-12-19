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

function getISTNow() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(ist.getUTCDate()).padStart(2, "0");
  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
  };
}

function buildMessage(slot, state, dateStr) {
  const rec = state?.dailyRecords?.[dateStr] || {};
  const isSleeping = Boolean(state?.activeSleep?.isSleeping);

  if (isSleeping && !FORCE && slot !== "test") {
    return null;
  }

  const slotMap = {
    "7am": {
      title: "Morning Pulse (7:00 AM)",
      body: "Plan today's 100-pt allotment and start your first deep sitting!",
      alarmId: "reset_1",
    },
    "1230pm": {
      title: "Midday Check-in (12:30 PM)",
      body: "Review your first half progress and stay on track.",
      alarmId: "checkin_1",
    },
    "530pm": {
      title: "Evening Focus (5:30 PM)",
      body: "Evening college 1h & deep sitting target check-in.",
      alarmId: "reset_2",
    },
    "9pm": {
      title: "Night Wrap-up (9:00 PM)",
      body: "Complete pending tasks to defend your streak today.",
      alarmId: "checkin_3",
    },
    test: {
      title: "Check me Test Alert",
      body: "Supabase + GitHub Cron + Firebase Cloud Messaging is working!",
      alarmId: "reset_1",
    },
  };

  if (slotMap[slot]) {
    return slotMap[slot];
  }

  // Auto-detect based on current IST time
  const { hour, minute } = getISTNow();
  const totalMins = hour * 60 + minute;

  if (totalMins >= 6 * 60 + 50 && totalMins <= 7 * 60 + 15) return slotMap["7am"];
  if (totalMins >= 12 * 60 + 20 && totalMins <= 12 * 60 + 45) return slotMap["1230pm"];
  if (totalMins >= 17 * 60 + 20 && totalMins <= 17 * 60 + 45) return slotMap["530pm"];
  if (totalMins >= 20 * 60 + 50 && totalMins <= 21 * 60 + 15) return slotMap["9pm"];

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
          timer.mode === "buzz_3m"
            ? "Reset to work alarm (3m buzz)"
            : timer.mode === "buzz_30s"
            ? "Working check-in alarm (30s buzz)"
            : "Scheduled study reminder",
        alarmId: timer.id,
      };
    }
  }

  if (FORCE) {
    return {
      title: "Check me Reminder",
      body: rec.sleepEndTime
        ? `Stay consistent today! Wake logged: ${rec.sleepEndTime}`
        : "Keep your study streak going today!",
      alarmId: "reset_1",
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
              channel_id: "check_me_alarms",
              sound: "default",
            },
          },
          data: {
            alarmId: String(msg.alarmId || ""),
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
