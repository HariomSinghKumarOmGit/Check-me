/**
 * Mac Autonomous Social Runner (Zero-VPS Local Worker)
 *
 * Runs automatically via macOS launchd every 15 minutes (or manually with `--slot <id>` / `--dry-run`).
 * Pairs with GitHub Actions (`run-social-automation.mjs`) as a hybrid $0 architecture:
 *   - Uses your signed-in Chrome profiles (9321-9328) for X, LinkedIn, Reddit, Substack, Bluesky & Gemini Web
 *   - Zero wasted Gemini API calls (heavy writing + art-style restyling uses Chrome Gemini 9326)
 *   - Falls back cleanly to local HTML/CSS framed PNG cards + FCM push alerts on any error
 *   - Enforces privacy scrubber (never leaks city, college, or contact info)
 *   - Auto-purges temp media after 24h (keeps only lightweight text records in Supabase)
 *
 * Usage:
 *   node scripts/mac-autonomous-runner.mjs                  # run due slots right now
 *   node scripts/mac-autonomous-runner.mjs --dry-run        # preview slots & captions without posting
 *   node scripts/mac-autonomous-runner.mjs --slot night-x   # force a specific slot
 *   node scripts/mac-autonomous-runner.mjs --cleanup        # run 24h media purge now
 */

import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { publishLinkedInApi } from "./linkedin-api.mjs";
import { buildRecapVideos, cleanupMediaDir, renderFramedCardPng } from "./media-pipeline.mjs";
import { CHROME_PUBLISHERS, runGeminiWebPrompt } from "./publish-chrome-social.mjs";
import {
  CHROME_PROFILES,
  DAILY_SLOTS,
  ERROR_CODES,
  PAUSED_PLATFORMS,
  RETENTION_HOURS,
  YOUTUBE_CHANNEL_ID,
  getISTDateStrOffset,
  getStyleForDay,
  getUTCNow,
  sanitizePublicText,
} from "./social-config.mjs";

const STATE_FILE = path.resolve(process.cwd(), ".tmp-clips/runner-state.json");
const SCHEDULER_STOP_LOCK = path.resolve(process.cwd(), ".tmp-clips/scheduler.stopped");
const LOCAL_STORE = path.resolve(process.cwd(), "data/sync-store.json");

function readSchedulerStopLock() {
  try {
    if (!fs.existsSync(SCHEDULER_STOP_LOCK)) return null;
    const raw = fs.readFileSync(SCHEDULER_STOP_LOCK, "utf8").trim();
    try {
      return JSON.parse(raw);
    } catch {
      return { stopped: true, reason: raw || "Hard lock file present" };
    }
  } catch {
    return null;
  }
}
const ON_TIME_WINDOW_MS = 35 * 60 * 1000;
const CATCH_UP_MAX_LAG_MS = 6 * 60 * 60 * 1000;
const PLATFORM_COOLDOWN_MS = 45 * 60 * 1000;
const RETRY_BACKOFF_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const WEB_SERVER_URL = "http://127.0.0.1:3000";

function loadEnvLocal() {
  const envFile = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const i = trimmed.indexOf("=");
    const k = trimmed.slice(0, i).trim();
    const v = trimmed.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvLocal();

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "";
const FIREBASE_SA_RAW = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "";

function readRunnerState() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    return {
      completedSlots: raw.completedSlots || {},
      slotStatus: raw.slotStatus || {},
      lastPublishedByPlatform: raw.lastPublishedByPlatform || {},
      suggestedSubreddits: raw.suggestedSubreddits || [],
      lastSubredditWeek: raw.lastSubredditWeek || "",
      seenVideoIds: raw.seenVideoIds || [],
      chromeAlertsSent: raw.chromeAlertsSent || {},
    };
  } catch {
    return {
      completedSlots: {},
      slotStatus: {},
      lastPublishedByPlatform: {},
      suggestedSubreddits: [],
      lastSubredditWeek: "",
      seenVideoIds: [],
      chromeAlertsSent: {},
    };
  }
}

function writeRunnerState(state) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

function hashNumber(seed) {
  const h = crypto.createHash("sha256").update(seed).digest();
  return h.readUInt32BE(0);
}

function formatClock(now) {
  return `${now.iso} | ${now.istHHMM} IST`;
}

function formatMsUTC(ms) {
  return new Date(ms).toISOString().replace(".000Z", "Z");
}

/**
 * Deterministic daily ±5 to ±20 min jitter anchored strictly on the UTC date & timeUTC.
 */
function getJitteredSlotUtcMs(slot, utcDateStr) {
  const [yyyy, mo, dd] = utcDateStr.split("-").map(Number);
  const [hh, mm] = slot.timeUTC.split(":").map(Number);
  const baseMs = Date.UTC(yyyy, mo - 1, dd, hh, mm, 0, 0);
  const dayStartMs = Date.UTC(yyyy, mo - 1, dd, 0, 0, 0, 0);
  const dayEndMs = Date.UTC(yyyy, mo - 1, dd, 23, 55, 0, 0);
  const n = hashNumber(`${utcDateStr}:${slot.id}`);
  const mag = 5 + (n % 16); // 5..20 minutes
  const sign = (n >> 8) % 2 === 0 ? 1 : -1;
  return Math.max(dayStartMs, Math.min(dayEndMs, baseMs + sign * mag * 60_000));
}

function getEntryKey(slotId, platform) {
  return `${slotId}:${platform || "system"}`;
}

function getEntryState(runnerState, now, slotId, platform) {
  const utcMap = runnerState.slotStatus[now.dateStr] || {};
  const key = getEntryKey(slotId, platform);
  if (utcMap[key]) return utcMap[key];
  // Legacy compatibility: avoid double-posting slots already completed under IST dateStr
  const legacyUtc = new Set(runnerState.completedSlots[now.dateStr] || []);
  const legacyIst = new Set(runnerState.completedSlots[now.istDateStr] || []);
  if (legacyUtc.has(slotId) || legacyIst.has(slotId)) {
    return { status: "published", attempts: 1, legacy: true };
  }
  return { status: "pending", attempts: 0 };
}

function setEntryState(runnerState, utcDateStr, slotId, platform, patch) {
  runnerState.slotStatus[utcDateStr] = runnerState.slotStatus[utcDateStr] || {};
  const key = getEntryKey(slotId, platform);
  const prev = runnerState.slotStatus[utcDateStr][key] || { status: "pending", attempts: 0 };
  runnerState.slotStatus[utcDateStr][key] = { ...prev, ...patch };
  // Keep only last 14 UTC days of slotStatus history
  const dates = Object.keys(runnerState.slotStatus).sort();
  for (const old of dates.slice(0, -14)) {
    delete runnerState.slotStatus[old];
  }
}

async function isChromePortAlive(profileId) {
  const cfg = CHROME_PROFILES[profileId];
  if (!cfg) return false;
  try {
    const res = await fetch(`http://127.0.0.1:${cfg.port}/json/version`, {
      signal: AbortSignal.timeout(1500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const VISIBLE_PREFERRED_PROFILES = new Set(["reddit"]);
const EPHEMERAL_CHROME_MODE = process.env.KEEP_CHROME_OPEN !== "true";

async function stopChromeProfile(platform) {
  if (!CHROME_PROFILES[platform]) return;
  try {
    await fetch(`${WEB_SERVER_URL}/api/profiles/${encodeURIComponent(platform)}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "stop" }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {}
  // Fallback: if the debug port is still open, close Chrome cleanly over CDP
  if (await isChromePortAlive(platform)) {
    try {
      const cfg = CHROME_PROFILES[platform];
      const ver = await fetch(`http://127.0.0.1:${cfg.port}/json/version`, {
        signal: AbortSignal.timeout(1500),
      }).then((r) => r.json());
      if (ver?.webSocketDebuggerUrl) {
        const ws = new WebSocket(ver.webSocketDebuggerUrl);
        await new Promise((resolve) => {
          const t = setTimeout(resolve, 2000);
          ws.addEventListener("open", () => {
            ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
            clearTimeout(t);
            setTimeout(resolve, 300);
          });
          ws.addEventListener("error", () => {
            clearTimeout(t);
            resolve();
          });
        });
        try { ws.close(); } catch {}
      }
    } catch {}
  }
}

async function ensureChromeProfileRunning(platform, dryRun = false) {
  if (!CHROME_PROFILES[platform]) return { ok: true };
  if (readSchedulerStopLock()) {
    console.log(`[STOPPED] Refusing to launch "${platform}" Chrome — scheduler hard-stop lock is active.`);
    return { ok: false, error: "SCHEDULER_STOPPED" };
  }
  if (await isChromePortAlive(platform)) return { ok: true, alreadyRunning: true };
  if (dryRun) return { ok: false, reason: "port_down_dry_run" };
  const action = VISIBLE_PREFERRED_PROFILES.has(platform) ? "show" : "start_hidden";
  try {
    const res = await fetch(`${WEB_SERVER_URL}/api/profiles/${encodeURIComponent(platform)}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return { ok: false, reason: `profile_api_${res.status}` };
    }
    const data = await res.json();
    const ok = await isChromePortAlive(platform);
    return ok
      ? { ok: true, autoStarted: true, mode: action, status: data?.profile?.status }
      : { ok: false, reason: data?.profile?.statusMessage || "port_still_down_after_start" };
  } catch (err) {
    return { ok: false, reason: err.message || "auto_start_failed" };
  }
}

async function supabaseGet(endpoint) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

async function supabaseUpsert(table, payload) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(payload),
    });
  } catch {}
}

async function sendAlert(platform, alertObj, postId = null, alarmKind = "automation_error") {
  const id = `alert-${platform}-${Date.now()}`;
  const iso = new Date().toISOString();
  console.warn(`[ALERT][${platform}] ${alertObj.title}: ${alertObj.message}`);

  // 1. Mirror into local sync-store.json so the Check-me UI banner & AlarmOverlay catch it immediately
  appendLocalAutomationAlert({
    id,
    platform,
    title: alertObj.title,
    message: alertObj.message,
    postId,
    createdAt: iso,
    read: false,
  });

  // 2. Mirror into Supabase automation_alerts table
  await supabaseUpsert("automation_alerts", {
    id,
    platform,
    title: alertObj.title,
    message: alertObj.message,
    post_id: postId,
    read: false,
    created_at: iso,
  });

  // 3. Best-effort local Web Push trigger (works when PWA is subscribed even without Firebase)
  try {
    await fetch("http://127.0.0.1:3000/api/push/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slot: alarmKind === "start_automation" ? "start_automation" : "automation_error",
        title: alertObj.title,
        body: alertObj.message,
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {}

  if (!FIREBASE_SA_RAW || !SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    const sa = JSON.parse(FIREBASE_SA_RAW);
    const rows = (await supabaseGet("fcm_tokens?select=token")) || [];
    if (!rows.length) return;
    const b64 = (v) => Buffer.from(v).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const now = Math.floor(Date.now() / 1000);
    const header = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = b64(
      JSON.stringify({
        iss: sa.client_email,
        scope: "https://www.googleapis.com/auth/firebase.messaging",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
      })
    );
    const sign = crypto.createSign("RSA-SHA256");
    sign.update(`${header}.${claim}`);
    sign.end();
    const jwt = `${header}.${claim}.${b64(sign.sign(sa.private_key))}`;
    const tokRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    });
    const tokData = await tokRes.json();
    if (!tokData.access_token) return;
    for (const row of rows) {
      if (!row.token) continue;
      await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokData.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            token: row.token,
            notification: { title: alertObj.title, body: alertObj.message },
            android: {
              priority: "high",
              notification: {
                channel_id: alarmKind === "automation_error" ? "check_me_errors_v2" : "check_me_alarms_v2",
                sound: alarmKind === "automation_error" ? "check_me_error" : "check_me_alarm",
              },
            },
            data: {
              source: "mac_social_runner",
              platform: String(platform),
              alarmKind: String(alarmKind),
            },
          },
        }),
      });
    }
  } catch {}
}

function appendLocalAutomationAlert(alert) {
  try {
    if (!fs.existsSync(LOCAL_STORE)) return;
    const raw = JSON.parse(fs.readFileSync(LOCAL_STORE, "utf8"));
    const state = raw?.state || {};
    const automation = state.automation || {
      enabled: true,
      alwaysOnFallback: true,
      hybridGeminiCaptions: true,
      activePreset: "builder_log",
      postingTimeIST: "21:30",
      youtubeChannelHandle: "@Daiylogs",
      xHandle: "",
      linkedinHandle: "",
      platforms: { x: false, linkedin: true, youtube: true, reddit: true, substack: true },
      defaultClipSpeed: 12,
      defaultClipDurationSec: 45,
      posts: [],
      alerts: [],
      streams: [],
    };
    const existing = Array.isArray(automation.alerts) ? automation.alerts : [];
    // Deduplicate identical unread title within the store
    const dup = existing.some((a) => !a.read && a.title === alert.title && a.platform === alert.platform);
    if (dup) return;
    automation.alerts = [alert, ...existing].slice(0, 40);
    state.automation = automation;
    raw.state = state;
    raw.updatedAt = new Date().toISOString();
    fs.writeFileSync(LOCAL_STORE, JSON.stringify(raw, null, 2), "utf8");
  } catch {}
}

async function checkChromeHealthAndAlert(tracker, now, runnerState, dryRun) {
  const autoPrefs = tracker?.settings?.alarmPreferences?.automationAlerts || {};
  if (autoPrefs.enabled === false) return;

  let profiles = [];
  try {
    const res = await fetch("http://127.0.0.1:3000/api/profiles", {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return;
    const data = await res.json();
    profiles = Array.isArray(data?.profiles) ? data.profiles : [];
  } catch {
    // Local web server might be restarting — skip silently
    return;
  }
  if (profiles.length === 0) return;

  runnerState.chromeAlertsSent = runnerState.chromeAlertsSent || {};
  const sentToday = new Set(runnerState.chromeAlertsSent[now.dateStr] || []);

  // 0. Auto-heal stopped enabled Chrome boxes ONLY when KEEP_CHROME_OPEN=true.
  // In default ephemeral mode (Mac health), Chrome boxes stay OFF until a slot is actually due.
  if (!EPHEMERAL_CHROME_MODE) {
    const activeBoxIds = new Set(["linkedin", "reddit", "substack", "bluesky", "gemini"]);
    for (const p of profiles) {
      if (p.boxEnabled && activeBoxIds.has(p.id) && p.status === "stopped") {
        if (dryRun) {
          const mode = VISIBLE_PREFERRED_PROFILES.has(p.id) ? "visible" : "hidden";
          console.log(`[DRY RUN][HEALTH][${p.id}] Chrome box is stopped — would auto-start ${mode}.`);
        } else {
          const heal = await ensureChromeProfileRunning(p.id, false);
          if (heal.autoStarted) {
            console.log(`[HEALTH][${p.id}] Auto-started Chrome box (${heal.mode}, port ${p.port}).`);
          } else if (!heal.ok) {
            console.log(`[HEALTH][${p.id}] Failed to auto-start Chrome box: ${heal.reason}`);
          }
        }
      }
    }
  }

  // 1. Check any Chrome box needing human login / CAPTCHA or in error state
  if (autoPrefs.alertOnNeedsHuman !== false) {
    for (const p of profiles) {
      if (p.status !== "needs_human" && p.status !== "error") continue;
      const key = `${p.id}:${p.status}`;
      if (sentToday.has(key)) continue;

      const title =
        p.status === "needs_human"
          ? `${p.label} needs login / interaction`
          : `${p.label} Chrome profile error`;
      const message =
        p.statusMessage ||
        `Open Live Boxes → ${p.label} → Show Window to fix and resume automation.`;

      if (dryRun) {
        console.log(`[DRY RUN][HEALTH][${p.id}] ${title} — ${message}`);
      } else {
        await sendAlert(p.platform || "system", { title, message }, null, "automation_error");
        sentToday.add(key);
      }
    }
  }

  // 2. Daily "Need to Start Automation" check if all boxes are stopped (skipped in ephemeral mode — stopped is healthy!)
  if (!EPHEMERAL_CHROME_MODE && autoPrefs.alertOnNeedsStart !== false && tracker?.automation?.enabled !== false) {
    const checkHHMM = autoPrefs.dailyStartCheckTimeHHMM || "10:00";
    const [ch, cm] = String(checkHHMM).split(":").map(Number);
    const checkMin = !isNaN(ch) && !isNaN(cm) ? ch * 60 + cm : 600;
    const allStopped = profiles.every((p) => p.status === "stopped");
    const startKey = "all:stopped:daily";

    if (
      allStopped &&
      !sentToday.has(startKey) &&
      now.istTimeMinutes >= checkMin &&
      now.istTimeMinutes <= checkMin + 35
    ) {
      const title = "Need to Start Automation";
      const message =
        "All Chrome automation boxes are stopped. Start them in Control Panel so today's posts run smoothly.";
      if (dryRun) {
        console.log(`[DRY RUN][HEALTH][start] ${title} — ${message}`);
      } else {
        await sendAlert("system", { title, message }, null, "start_automation");
        sentToday.add(startKey);
      }
    }
  }

  if (!dryRun) {
    // Keep only the last 7 days of health-alert dedup keys
    runnerState.chromeAlertsSent[now.dateStr] = Array.from(sentToday);
    const dates = Object.keys(runnerState.chromeAlertsSent).sort();
    for (const oldDate of dates.slice(0, -7)) {
      delete runnerState.chromeAlertsSent[oldDate];
    }
  }
}

async function fetchTrackerState() {
  const remote = await supabaseGet("tracker_state?id=eq.primary&select=state&limit=1");
  if (remote?.[0]?.state) return remote[0].state;
  if (fs.existsSync(LOCAL_STORE)) {
    try {
      return JSON.parse(fs.readFileSync(LOCAL_STORE, "utf8")).state || {};
    } catch {}
  }
  return {};
}

async function fetchLatestYouTubeVideo(channelId) {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const block = (xml.match(/<entry>([\s\S]*?)<\/entry>/) || [])[1];
    if (!block) return null;
    const videoId = (block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
    const title = (block.match(/<title>([^<]+)<\/title>/) || [])[1];
    const published = (block.match(/<published>([^<]+)<\/published>/) || [])[1];
    if (!videoId) return null;
    return {
      videoId,
      title: (title || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"'),
      url: `https://www.youtube.com/watch?v=${videoId}`,
      publishedAt: published || "",
    };
  } catch {
    return null;
  }
}

function buildCopy({ slot, rec, yesterdayRec, latestVideo, dateStr, style }) {
  const firstHalf = (rec.firstHalfLog || rec.syllabusNotes || "").trim();
  const secondHalf = (rec.secondHalfLog || rec.sittingNotes || "").trim();
  const yLog = (yesterdayRec.secondHalfLog || yesterdayRec.firstHalfLog || "").trim();
  const focusNote = firstHalf || secondHalf || yLog || "showing up, shipping code & staying locked in";
  const isPro = slot.tone === "professional";
  const streamLine = latestVideo ? `\n\nLatest stream: ${latestVideo.title}\n${latestVideo.url}` : "";

  if (slot.kind === "morning") {
    if (isPro) {
      return sanitizePublicText(
        `Starting the day (${dateStr}) focused on ${focusNote}. Breaking work into two structured deep-work blocks and logging progress transparently. What is your top priority today?`
      );
    }
    return sanitizePublicText(
      `gm — locked in for ${dateStr}. today's game plan: ${focusNote}. zero excuses, we move. what's everyone grinding on today?`
    );
  }
  if (slot.kind === "midday_goal") {
    return sanitizePublicText(
      `midday check-in: halfway through the block (${focusNote}). lowkey the biggest hack is just closing 20 tabs and shipping one real thing before lunch.`
    );
  }
  if (slot.kind === "afternoon") {
    return sanitizePublicText(
      `afternoon update — still at the desk. ${secondHalf || "chipping away at the hardest task first so tonight feels lighter."} how's your day holding up so far?`
    );
  }
  if (slot.kind === "night" || slot.kind === "night_recap") {
    return sanitizePublicText(
      `wrapping up ${dateStr}. real talk: ${focusNote}.${streamLine}\n\nrest up & run it back tomorrow. gn`
    );
  }
  // Evening recap with media
  if (isPro) {
    return sanitizePublicText(
      `Daily Progress Recap — ${dateStr}\n\nKey focus: ${focusNote}${streamLine}\n\nVisual style rotation: ${style.label}. Sharing daily execution notes openly to stay accountable.`
    );
  }
  return sanitizePublicText(
    `daily recap (${dateStr}) — ${focusNote}.${streamLine}\n\nframed today's shot in ${style.label.toLowerCase()} vibes. small steps compound fr. how did today go for you?`
  );
}

const CLOUD_CLIP_URL =
  process.env.CLOUD_CLIP_URL ||
  "https://github.com/HariomSinghKumarOmGit/Check-me/releases/download/daily-clip/recap-clip.mp4";
const LOCAL_YTDLP_ENABLED = process.env.LOCAL_YTDLP_ENABLED === "true";

async function downloadCloudClipIfFresh(outPath) {
  try {
    const head = await fetch(CLOUD_CLIP_URL, { method: "HEAD", signal: AbortSignal.timeout(8000) });
    if (!head.ok) return null;
    const len = Number(head.headers.get("content-length") || "0");
    // Data-saver guardrail: skip if larger than 12 MB
    if (len > 12 * 1024 * 1024) return null;
    const lastMod = head.headers.get("last-modified");
    if (lastMod && Date.now() - Date.parse(lastMod) > 36 * 60 * 60 * 1000) return null;
    const res = await fetch(CLOUD_CLIP_URL, { signal: AbortSignal.timeout(25000) });
    if (!res.ok) return null;
    fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
    return outPath;
  } catch {
    return null;
  }
}

async function prepareDailyRecapMedia(latestVideo, contextText, dayOfYear, dryRun) {
  const style = getStyleForDay(dayOfYear);
  const workDir = path.resolve(process.cwd(), ".tmp-clips/daily");
  fs.mkdirSync(workDir, { recursive: true });
  const rawThumb = path.join(workDir, "stream-thumb.jpg");
  const framedCard = path.join(workDir, `framed-card-${style.id}.png`);
  const geminiOut = path.join(workDir, `gemini-${style.id}.png`);
  const cloudClipPath = path.join(workDir, "cloud-recap-clip.mp4");
  const maxReuseAgeMs = 2 * 60 * 60 * 1000;

  // Reuse fresh media generated earlier in the last 2 hours so retry ticks don't re-download streams
  if (!dryRun && fs.existsSync(framedCard)) {
    const ageMs = Date.now() - fs.statSync(framedCard).mtimeMs;
    if (ageMs >= 0 && ageMs < maxReuseAgeMs) {
      const cachedLandscape = fs.existsSync(cloudClipPath)
        ? cloudClipPath
        : path.join(workDir, "recap-16x9.mp4");
      const cachedVertical = path.join(workDir, "recap-9x16.mp4");
      const images = [geminiOut, framedCard].filter((p) => fs.existsSync(p));
      return {
        landscapeVideo: fs.existsSync(cachedLandscape) ? cachedLandscape : null,
        verticalReel: fs.existsSync(cachedVertical) ? cachedVertical : null,
        images,
        style,
      };
    }
  }

  let baseFrame = null;
  let videos = null;

  if (latestVideo?.videoId && !dryRun) {
    try {
      const thumbUrl = `https://i.ytimg.com/vi/${latestVideo.videoId}/maxresdefault.jpg`;
      const res = await fetch(thumbUrl, { signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        fs.writeFileSync(rawThumb, Buffer.from(await res.arrayBuffer()));
        baseFrame = rawThumb;
      }
    } catch (err) {
      console.warn("Thumbnail fetch skipped:", err.message);
    }

    // Data-saver mode (default): fetch tiny cloud-clipped MP4 from GitHub Actions instead of downloading full YouTube stream locally
    if (!LOCAL_YTDLP_ENABLED) {
      const fetched = await downloadCloudClipIfFresh(cloudClipPath);
      if (fetched) {
        videos = { landscapePath: fetched, verticalPath: null };
        console.log(`[CLOUD-CLIP] Downloaded small pre-clipped recap from GitHub Actions (${(fs.statSync(fetched).size / (1024 * 1024)).toFixed(2)} MB).`);
      } else {
        console.log("[DATA-SAVER] Skipping local yt-dlp download; using cloud card/thumbnail (set LOCAL_YTDLP_ENABLED=true to force local download).");
      }
    } else {
      const rawVideo = path.join(workDir, `${latestVideo.videoId}-raw.mp4`);
      const partVideo = `${rawVideo}.part`;
      try {
        // Download only a bounded short clip (max 3 min / 60 MB) so multi-hour streams never stall or fill disk
        if (!fs.existsSync(rawVideo)) {
          if (fs.existsSync(partVideo)) {
            try { fs.unlinkSync(partVideo); } catch {}
          }
          execFileSync(
            "yt-dlp",
            [
              "-f", "18/134/bestvideo[height<=480]",
              "--no-playlist",
              "--no-part",
              "--max-filesize", "60M",
              "--download-sections", "*00:00:00-00:03:00",
              "--force-keyframes-at-cuts",
              "-o", rawVideo,
              latestVideo.url,
            ],
            { stdio: "ignore", timeout: 60000 }
          );
        }
        if (fs.existsSync(rawVideo)) {
          videos = buildRecapVideos({
            sourceVideoPath: rawVideo,
            titleText: "Daily Reset Stream",
            subtitleText: latestVideo.title.slice(0, 38) || "Study & Build Log",
            targetSeconds: 38,
            dayOfYear,
            outDir: workDir,
          });
          const frame2 = path.join(workDir, "frame-mid.jpg");
          try {
            execFileSync("ffmpeg", ["-y", "-ss", "120", "-i", rawVideo, "-frames:v", "1", "-q:v", "3", frame2], {
              stdio: "ignore",
            });
          } catch {
            try {
              execFileSync("ffmpeg", ["-y", "-ss", "5", "-i", rawVideo, "-frames:v", "1", "-q:v", "3", frame2], {
                stdio: "ignore",
              });
            } catch {}
          }
          if (fs.existsSync(frame2)) baseFrame = frame2;
        }
      } catch (err) {
        if (fs.existsSync(partVideo)) {
          try { fs.unlinkSync(partVideo); } catch {}
        }
        console.warn("Video clip build skipped:", err.message);
      }
    }
  }

  // Try Chrome Gemini (9326) to restyle the frame in today's art form (on-demand launch & immediate close)
  let heroImagePath = null;
  if (!dryRun) {
    const geminiReady = await ensureChromeProfileRunning("gemini", false);
    if (geminiReady.ok) {
      try {
        const gRes = await runGeminiWebPrompt({
          prompt: `${style.prompt}\nContext: ${sanitizePublicText(contextText).slice(0, 240)}`,
          attachImagePath: baseFrame,
          expectImage: true,
          outImagePath: geminiOut,
        });
        if (gRes.ok && fs.existsSync(gRes.imagePath)) {
          heroImagePath = gRes.imagePath;
        } else {
          await sendAlert("gemini", ERROR_CODES.GEMINI_WEB_FALLBACK());
        }
      } finally {
        if (EPHEMERAL_CHROME_MODE) {
          await stopChromeProfile("gemini");
          console.log("[CHROME] Closed gemini box after art generation (ephemeral mode).");
        }
      }
    } else {
      await sendAlert("gemini", ERROR_CODES.GEMINI_WEB_FALLBACK());
    }
  }

  const nowUtc = getUTCNow();
  // Always build crisp minimal HTML/CSS framed card as hero fallback OR companion frame!
  renderFramedCardPng({
    imagePath: heroImagePath || baseFrame,
    eyebrow: `DAILYLOGS · ${style.label.toUpperCase()}`,
    headline: latestVideo ? latestVideo.title.slice(0, 44) : "Daily Build Check-In",
    subtext: sanitizePublicText(contextText).slice(0, 120),
    badges: [style.id, "daily-log"],
    footerLeft: "@Daiylogs",
    footerRight: nowUtc.istDateStr,
    style,
    outPath: framedCard,
  });

  const images = [heroImagePath, framedCard].filter((p) => p && fs.existsSync(p));
  return {
    landscapeVideo: videos?.landscapePath || null,
    verticalReel: videos?.verticalPath || null,
    images,
    style,
  };
}

async function publishBlueskyApi(text) {
  const handle = process.env.BSKY_HANDLE || "";
  const password = process.env.BSKY_APP_PASSWORD || "";
  if (!handle || !password) return null;
  const auth = await fetch("https://bsky.social/xrpc/com.atproto.server.createSession", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: handle, password }),
  }).then((r) => r.json());
  if (!auth.accessJwt || !auth.did) throw new Error("Bluesky API login failed");
  const res = await fetch("https://bsky.social/xrpc/com.atproto.repo.createRecord", {
    method: "POST",
    headers: { Authorization: `Bearer ${auth.accessJwt}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      repo: auth.did,
      collection: "app.bsky.feed.post",
      record: { text: sanitizePublicText(text).slice(0, 300), createdAt: new Date().toISOString() },
    }),
  });
  if (!res.ok) throw new Error(`Bluesky API ${res.status}`);
  return res.json();
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const textOnlyMode = args.includes("--text-only");
  const forceSlotIdx = args.indexOf("--slot");
  const forcedSlot = forceSlotIdx >= 0 ? args[forceSlotIdx + 1] : null;
  const forcePlatformIdx = args.indexOf("--platform");
  const forcedPlatform = forcePlatformIdx >= 0 ? args[forcePlatformIdx + 1] : null;

  if (args.includes("--cleanup")) {
    console.log("Cleanup:", cleanupMediaDir(undefined, RETENTION_HOURS, false));
    return;
  }

  const now = getUTCNow();

  // HARD KILL SWITCH: If stopped from the dashboard or CLI, exit immediately without touching Chrome or network.
  const stopLock = readSchedulerStopLock();
  if (stopLock) {
    console.log(
      `[${formatClock(now)}] [STOPPED] Hard lock active (${stopLock.stoppedAt || "manual stop"}) — exiting immediately. No Chrome launched, no posts run.`
    );
    return;
  }

  const runnerState = readRunnerState();
  runnerState.completedSlots[now.istDateStr] = runnerState.completedSlots[now.istDateStr] || [];

  // Always prune expired (>24h) temp media on every wake
  cleanupMediaDir(undefined, RETENTION_HOURS, false);

  const tracker = await fetchTrackerState();
  const rec = tracker?.dailyRecords?.[now.istDateStr] || {};
  const yesterday = getISTDateStrOffset(-1, new Date(now.epochMs));
  const yesterdayRec = tracker?.dailyRecords?.[yesterday] || {};
  const latestVideo = await fetchLatestYouTubeVideo(YOUTUBE_CHANNEL_ID);
  const style = getStyleForDay(now.dayOfYear);

  console.log(`[${formatClock(now)}] Runner start${dryRun ? " (dry-run)" : ""}${forcedSlot ? ` (forced slot=${forcedSlot}${forcedPlatform ? `, platform=${forcedPlatform}` : ""})` : ""}.`);

  // Respect global automation toggle (keep Mac completely idle when posting is turned off)
  if (!forcedSlot && tracker?.automation?.enabled === false) {
    console.log(`[${formatClock(now)}] Automation is OFF in settings — exiting immediately (no Chrome launched).`);
    return;
  }

  // Check local Chrome profile health & alert on needs_human/error (no idle Chrome launch in ephemeral mode)
  await checkChromeHealthAndAlert(tracker, now, runnerState, dryRun);

  // Build eligible (slot, platform) tasks referenced strictly to UTC epoch timestamps
  const candidates = [];
  for (const slot of DAILY_SLOTS) {
    if (forcedSlot && slot.id !== forcedSlot) continue;
    const targetMs = getJitteredSlotUtcMs(slot, now.dateStr);
    const lagMs = now.epochMs - targetMs;

    if (!forcedSlot) {
      if (lagMs < 0 || lagMs > CATCH_UP_MAX_LAG_MS) continue;
    }

    const targets = slot.kind === "checkin_push" ? ["system"] : slot.platforms;
    for (const platform of targets) {
      if (forcedPlatform && platform !== forcedPlatform) continue;
      if (platform === "youtube_shorts") continue;
      if (platform !== "system" && (PAUSED_PLATFORMS.has(platform) || tracker?.automation?.platforms?.[platform] === false)) {
        if (forcedSlot || forcedPlatform) {
          console.log(`[PAUSED] Skipping ${slot.id} -> ${platform} (paused/disabled).`);
        }
        continue;
      }

      const st = getEntryState(runnerState, now, slot.id, platform);
      if (!forcedSlot) {
        if (st.status === "published" || st.status === "skipped") continue;
        if (st.attempts >= MAX_ATTEMPTS) continue;
        if (st.lastAttemptAt && now.epochMs - Date.parse(st.lastAttemptAt) < RETRY_BACKOFF_MS) {
          continue;
        }
      }

      const isCatchUp = !forcedSlot && lagMs > ON_TIME_WINDOW_MS;
      candidates.push({ slot, platform, targetMs, lagMs, isCatchUp, st });
    }
  }

  // Catch-up policy: at most 1 latest missed slot per platform (with 45-min platform cooldown)
  const selected = [];
  const catchUpByPlatform = new Map();
  for (const item of candidates) {
    if (item.isCatchUp) {
      const prev = catchUpByPlatform.get(item.platform);
      if (!prev || item.targetMs > prev.targetMs) {
        catchUpByPlatform.set(item.platform, item);
      }
    } else {
      selected.push(item);
    }
  }
  for (const [platform, item] of catchUpByPlatform.entries()) {
    // Skip stale catch-up if a newer slot on the same platform was already published or is selected today
    const hasNewerPublished = DAILY_SLOTS.some((s) => {
      if (!s.platforms.includes(platform)) return false;
      const sTargetMs = getJitteredSlotUtcMs(s, now.dateStr);
      if (sTargetMs <= item.targetMs) return false;
      const sState = getEntryState(runnerState, now, s.id, platform);
      return sState.status === "published";
    });
    const hasNewerSelected = selected.some((s) => s.platform === platform && s.targetMs > item.targetMs);
    if (hasNewerPublished || hasNewerSelected) {
      if (!dryRun) {
        setEntryState(runnerState, now.dateStr, item.slot.id, platform, {
          status: "skipped",
          lastAttemptAt: now.iso,
          lastError: "superseded_by_newer_slot",
        });
      }
      console.log(`[SKIPPED] Stale catch-up ${item.slot.id} -> ${platform} (newer slot already published/queued).`);
      continue;
    }

    const lastPubIso = runnerState.lastPublishedByPlatform[platform];
    const lastPubMs = lastPubIso ? Date.parse(lastPubIso) : 0;
    if (lastPubMs && now.epochMs - lastPubMs < PLATFORM_COOLDOWN_MS) {
      const waitMin = Math.ceil((PLATFORM_COOLDOWN_MS - (now.epochMs - lastPubMs)) / 60000);
      console.log(`[COOLDOWN] Skipping catch-up ${item.slot.id} -> ${platform} (wait ~${waitMin}m).`);
      continue;
    }
    selected.push(item);
  }
  selected.sort((a, b) => a.targetMs - b.targetMs);

  const isActiveSlot = (slot) =>
    slot.kind === "checkin_push" ||
    slot.platforms.some(
      (p) => p !== "youtube_shorts" && !PAUSED_PLATFORMS.has(p) && tracker?.automation?.platforms?.[p] !== false
    );

  if (selected.length === 0) {
    if (!dryRun) writeRunnerState(runnerState);
    let nextSlots = DAILY_SLOTS
      .filter(isActiveSlot)
      .map((slot) => ({ slot, targetMs: getJitteredSlotUtcMs(slot, now.dateStr) }))
      .filter((x) => x.targetMs > now.epochMs)
      .sort((a, b) => a.targetMs - b.targetMs)
      .slice(0, 3);
    if (nextSlots.length === 0) {
      const tomorrowUtc = new Date(now.epochMs + 86400000).toISOString().slice(0, 10);
      nextSlots = DAILY_SLOTS
        .filter(isActiveSlot)
        .map((slot) => ({ slot, targetMs: getJitteredSlotUtcMs(slot, tomorrowUtc) }))
        .sort((a, b) => a.targetMs - b.targetMs)
        .slice(0, 3);
    }
    const nextLabel = nextSlots.map((x) => `${x.slot.id}@${formatMsUTC(x.targetMs)}`).join(", ");
    console.log(
      `[${formatClock(now)}] No due slots right now.${nextLabel ? ` Next UTC: ${nextLabel}` : ""}`
    );
    return;
  }

  let cachedMedia = null;
  for (const item of selected) {
    const { slot, platform, targetMs, lagMs, isCatchUp, st } = item;
    const copy = buildCopy({ slot, rec, yesterdayRec, latestVideo, dateStr: now.istDateStr, style });
    const lagMin = Math.round(lagMs / 60000);

    if (slot.kind === "checkin_push") {
      const hasContent = Boolean(rec.firstHalfLog || rec.secondHalfLog || (latestVideo?.publishedAt || "").startsWith(now.istDateStr));
      if (!hasContent && !dryRun) {
        await sendAlert("system", ERROR_CODES.MISSING_DAILY_LOG());
      }
      if (!dryRun) {
        setEntryState(runnerState, now.dateStr, slot.id, "system", {
          status: "published",
          attempts: st.attempts + 1,
          lastAttemptAt: now.iso,
          publishedAt: now.iso,
        });
      }
      console.log(`[CHECKIN] ${slot.id} handled (hasContent=${hasContent}).`);
      continue;
    }

    if (dryRun) {
      console.log(
        `[DRY RUN][${slot.id} -> ${platform}] target=${formatMsUTC(targetMs)} lag=${lagMin}m catchUp=${isCatchUp} attempt=${st.attempts + 1}/${MAX_ATTEMPTS}\n${copy}\n`
      );
      continue;
    }

    const needsMedia =
      !textOnlyMode &&
      (slot.kind === "recap_media" || slot.kind === "night_recap" || slot.kind === "shorts_reel");
    if (needsMedia && !cachedMedia) {
      cachedMedia = await prepareDailyRecapMedia(latestVideo, copy, now.dayOfYear, dryRun);
    }

    let result;
    const useBlueskyApi = platform === "bluesky" && Boolean(process.env.BSKY_APP_PASSWORD);
    const useLinkedInApi = platform === "linkedin" && Boolean(process.env.LINKEDIN_ACCESS_TOKEN);
    const useChrome = !(useBlueskyApi || useLinkedInApi);
    let chromeStarted = false;
    try {
      if (useChrome && CHROME_PROFILES[platform]) {
        const ready = await ensureChromeProfileRunning(platform, false);
        if (!ready.ok) {
          result = { ok: false, platform, code: "MEDIA_UPLOAD_FAILED", error: `Chrome ${platform} unavailable: ${ready.reason}` };
        } else {
          chromeStarted = Boolean(ready.autoStarted);
          if (ready.autoStarted) {
            console.log(`[CHROME] Launched "${platform}" on demand for ${slot.id}.`);
          }
        }
      }

      if (!result) {
        if (useBlueskyApi) {
          await publishBlueskyApi(copy);
          result = { ok: true, platform: "bluesky", via: "api" };
        } else if (useLinkedInApi) {
          const apiRes = await publishLinkedInApi(copy);
          if (apiRes?.skipped) {
            result = { ok: false, platform: "linkedin", code: "MEDIA_UPLOAD_FAILED", error: apiRes.reason };
          } else {
            result = { ok: true, platform: "linkedin", via: "api", id: apiRes?.id || null };
          }
        } else if (CHROME_PUBLISHERS[platform]) {
          const mediaFiles = needsMedia
            ? platform === "x"
              ? [cachedMedia?.landscapeVideo, ...(cachedMedia?.images || [])].filter(Boolean)
              : platform === "linkedin"
                ? (cachedMedia?.images?.length ? cachedMedia.images : [cachedMedia?.landscapeVideo]).filter(Boolean)
                : cachedMedia?.images || []
            : [];
          result =
            platform === "reddit"
              ? await CHROME_PUBLISHERS.reddit({
                  title: copy.split("\n")[0].slice(0, 120),
                  body: copy,
                  mediaFiles,
                })
              : await CHROME_PUBLISHERS[platform]({ text: copy, mediaFiles });
        } else {
          result = { ok: false, platform, code: "UNSUPPORTED_PLATFORM" };
        }
      }
    } catch (err) {
      result = { ok: false, platform, code: "MEDIA_UPLOAD_FAILED", error: err.message };
    } finally {
      // Ephemeral mode (Mac health): close this Chrome profile immediately after posting
      if (useChrome && EPHEMERAL_CHROME_MODE && CHROME_PROFILES[platform] && (chromeStarted || await isChromePortAlive(platform))) {
        await stopChromeProfile(platform);
        console.log(`[CHROME] Closed "${platform}" box after ${slot.id} (ephemeral mode).`);
      }
    }

    const attempts = st.attempts + 1;
    const attemptIso = new Date().toISOString();
    const postId = `${now.dateStr}-${slot.id}-${platform}`;
    await supabaseUpsert("automation_posts", {
      id: postId,
      date: now.istDateStr,
      platform,
      preset: slot.tone,
      content: copy,
      is_evergreen: !latestVideo,
      status: result.ok ? "published" : attempts >= MAX_ATTEMPTS ? "dead_letter" : "failed",
      attempts,
      error_message: result.ok ? null : result.error || result.code,
      published_at: result.ok ? attemptIso : null,
      updated_at: attemptIso,
    });

    if (!result.ok) {
      setEntryState(runnerState, now.dateStr, slot.id, platform, {
        status: attempts >= MAX_ATTEMPTS ? "dead_letter" : "failed",
        attempts,
        lastAttemptAt: attemptIso,
        lastError: result.error || result.code,
      });
      const alertFn = ERROR_CODES[result.code] || (() => ERROR_CODES.MEDIA_UPLOAD_FAILED(platform, result.error || result.code));
      await sendAlert(platform, alertFn(platform, result.error || result.code), postId);
      console.error(`[FAILED] ${slot.id} -> ${platform} (attempt ${attempts}/${MAX_ATTEMPTS}, lag=${lagMin}m): ${result.error || result.code}`);
    } else {
      setEntryState(runnerState, now.dateStr, slot.id, platform, {
        status: "published",
        attempts,
        lastAttemptAt: attemptIso,
        publishedAt: attemptIso,
        lastError: null,
      });
      runnerState.lastPublishedByPlatform[platform] = attemptIso;
      console.log(
        `[PUBLISHED] ${slot.id} -> ${platform} (${attemptIso}${isCatchUp ? ", catch-up" : ""}${result.mediaFallback ? ", text-only fallback" : ""})`
      );
    }
    writeRunnerState(runnerState);
  }

  writeRunnerState(runnerState);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
