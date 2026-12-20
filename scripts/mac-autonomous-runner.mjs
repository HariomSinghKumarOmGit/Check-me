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
import { buildRecapVideos, cleanupMediaDir, renderFramedCardPng } from "./media-pipeline.mjs";
import { CHROME_PUBLISHERS, runGeminiWebPrompt } from "./publish-chrome-social.mjs";
import {
  DAILY_SLOTS,
  ERROR_CODES,
  RETENTION_HOURS,
  YOUTUBE_CHANNEL_ID,
  getISTNow,
  getStyleForDay,
  sanitizePublicText,
} from "./social-config.mjs";

const STATE_FILE = path.resolve(process.cwd(), ".tmp-clips/runner-state.json");
const LOCAL_STORE = path.resolve(process.cwd(), "data/sync-store.json");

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
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return { completedSlots: {}, suggestedSubreddits: [], lastSubredditWeek: "", seenVideoIds: [] };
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

/**
 * Deterministic daily ±5 to ±20 min jitter per slot so posts never hit robotic timestamps.
 */
function getJitteredSlotMinutes(slot, dateStr) {
  const [hh, mm] = slot.timeIST.split(":").map(Number);
  const base = hh * 60 + mm;
  const n = hashNumber(`${dateStr}:${slot.id}`);
  const mag = 5 + (n % 16); // 5..20 minutes
  const sign = (n >> 8) % 2 === 0 ? 1 : -1;
  return Math.max(0, Math.min(23 * 60 + 55, base + sign * mag));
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
                channel_id: alarmKind === "automation_error" ? "check_me_errors" : "check_me_alarms",
                sound: "default",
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
      platforms: { x: true, linkedin: true, youtube: true },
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

  // 2. Daily "Need to Start Automation" check if all boxes are stopped
  if (autoPrefs.alertOnNeedsStart !== false && tracker?.automation?.enabled !== false) {
    const checkHHMM = autoPrefs.dailyStartCheckTimeHHMM || "10:00";
    const [ch, cm] = String(checkHHMM).split(":").map(Number);
    const checkMin = !isNaN(ch) && !isNaN(cm) ? ch * 60 + cm : 600;
    const allStopped = profiles.every((p) => p.status === "stopped");
    const startKey = "all:stopped:daily";

    if (
      allStopped &&
      !sentToday.has(startKey) &&
      now.timeMinutes >= checkMin &&
      now.timeMinutes <= checkMin + 35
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

async function prepareDailyRecapMedia(latestVideo, contextText, dayOfYear, dryRun) {
  const style = getStyleForDay(dayOfYear);
  const workDir = path.resolve(process.cwd(), ".tmp-clips/daily");
  fs.mkdirSync(workDir, { recursive: true });
  const rawThumb = path.join(workDir, "stream-thumb.jpg");
  let baseFrame = null;
  let videos = null;

  if (latestVideo?.videoId && !dryRun) {
    try {
      const thumbUrl = `https://i.ytimg.com/vi/${latestVideo.videoId}/maxresdefault.jpg`;
      const res = await fetch(thumbUrl);
      if (res.ok) {
        fs.writeFileSync(rawThumb, Buffer.from(await res.arrayBuffer()));
        baseFrame = rawThumb;
      }
      // Download & render 16:9 + 9:16 animated reel with 10% calm music
      const rawVideo = path.join(workDir, `${latestVideo.videoId}-raw.mp4`);
      if (!fs.existsSync(rawVideo)) {
        execFileSync(
          "yt-dlp",
          ["-f", "298/134/bestvideo[height<=720]", "--no-playlist", "-o", rawVideo, latestVideo.url],
          { stdio: "ignore", timeout: 180000 }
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
        execFileSync("ffmpeg", ["-y", "-ss", "360", "-i", rawVideo, "-frames:v", "1", "-q:v", "3", frame2], {
          stdio: "ignore",
        });
        if (fs.existsSync(frame2)) baseFrame = frame2;
      }
    } catch (err) {
      console.warn("Video clip build skipped:", err.message);
    }
  }

  // Try Chrome Gemini (9326) to restyle the frame in today's art form (zero API cost!)
  let heroImagePath = null;
  if (!dryRun) {
    const geminiOut = path.join(workDir, `gemini-${style.id}.png`);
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
  }

  // Always build crisp minimal HTML/CSS framed card as hero fallback OR companion frame!
  const framedCard = path.join(workDir, `framed-card-${style.id}.png`);
  renderFramedCardPng({
    imagePath: heroImagePath || baseFrame,
    eyebrow: `DAILYLOGS · ${style.label.toUpperCase()}`,
    headline: latestVideo ? latestVideo.title.slice(0, 44) : "Daily Build Check-In",
    subtext: sanitizePublicText(contextText).slice(0, 120),
    badges: [style.id, "daily-log"],
    footerLeft: "@Daiylogs",
    footerRight: getISTNow().dateStr,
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
  const forceSlotIdx = args.indexOf("--slot");
  const forcedSlot = forceSlotIdx >= 0 ? args[forceSlotIdx + 1] : null;

  if (args.includes("--cleanup")) {
    console.log("Cleanup:", cleanupMediaDir(undefined, RETENTION_HOURS, false));
    return;
  }

  const now = getISTNow();
  const runnerState = readRunnerState();
  runnerState.completedSlots[now.dateStr] = runnerState.completedSlots[now.dateStr] || [];
  const doneToday = new Set(runnerState.completedSlots[now.dateStr]);

  // Always prune expired (>24h) temp media on every wake
  cleanupMediaDir(undefined, RETENTION_HOURS, false);

  const tracker = await fetchTrackerState();
  const rec = tracker?.dailyRecords?.[now.dateStr] || {};
  const yesterday = new Date(Date.now() - 86400000 + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const yesterdayRec = tracker?.dailyRecords?.[yesterday] || {};
  const latestVideo = await fetchLatestYouTubeVideo(YOUTUBE_CHANNEL_ID);
  const style = getStyleForDay(now.dayOfYear);

  // Check local Chrome profile health & alert automatically on needs_human/error/all_stopped
  await checkChromeHealthAndAlert(tracker, now, runnerState, dryRun);

  const dueSlots = DAILY_SLOTS.filter((slot) => {
    if (forcedSlot) return slot.id === forcedSlot;
    if (doneToday.has(slot.id)) return false;
    const targetMin = getJitteredSlotMinutes(slot, now.dateStr);
    // Fire if we're within [targetMin, targetMin + 35m] window
    return now.timeMinutes >= targetMin && now.timeMinutes <= targetMin + 35;
  });

  if (dueSlots.length === 0) {
    if (!dryRun) writeRunnerState(runnerState);
    console.log(`[${now.dateStr} ${now.hhmm} IST] No due slots right now.`);
    return;
  }

  let cachedMedia = null;
  for (const slot of dueSlots) {
    const copy = buildCopy({ slot, rec, yesterdayRec, latestVideo, dateStr: now.dateStr, style });

    if (slot.kind === "checkin_push") {
      const hasContent = Boolean(rec.firstHalfLog || rec.secondHalfLog || (latestVideo?.publishedAt || "").startsWith(now.dateStr));
      if (!hasContent && !dryRun) {
        await sendAlert("system", ERROR_CODES.MISSING_DAILY_LOG());
      }
      if (!dryRun) doneToday.add(slot.id);
      continue;
    }

    const needsMedia = slot.kind === "recap_media" || slot.kind === "night_recap" || slot.kind === "shorts_reel";
    if (needsMedia && !cachedMedia) {
      cachedMedia = await prepareDailyRecapMedia(latestVideo, copy, now.dayOfYear, dryRun);
    }

    for (const platform of slot.platforms) {
      if (dryRun) {
        console.log(`[DRY RUN][${slot.id} -> ${platform}] (${slot.tone})\n${copy}\n`);
        continue;
      }

      if (platform === "youtube_shorts") {
        console.log(`[INFO] 9:16 reel ready for YouTube Shorts (9323): ${cachedMedia?.verticalReel || "none"}`);
        continue;
      }

      let result;
      try {
        if (platform === "bluesky" && process.env.BSKY_APP_PASSWORD) {
          await publishBlueskyApi(copy);
          result = { ok: true, platform: "bluesky", via: "api" };
        } else if (CHROME_PUBLISHERS[platform]) {
          const mediaFiles = needsMedia
            ? platform === "x" || platform === "linkedin"
              ? [cachedMedia?.landscapeVideo, ...(cachedMedia?.images || [])].filter(Boolean)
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
      } catch (err) {
        result = { ok: false, platform, code: "MEDIA_UPLOAD_FAILED", error: err.message };
      }

      const postId = `${now.dateStr}-${slot.id}-${platform}`;
      await supabaseUpsert("automation_posts", {
        id: postId,
        date: now.dateStr,
        platform,
        preset: slot.tone,
        content: copy,
        is_evergreen: !latestVideo,
        status: result.ok ? "published" : "failed",
        attempts: 1,
        error_message: result.ok ? null : result.code || result.error,
        published_at: result.ok ? now.iso : null,
        updated_at: now.iso,
      });

      if (!result.ok) {
        const alertFn = ERROR_CODES[result.code] || (() => ERROR_CODES.MEDIA_UPLOAD_FAILED(platform, result.error || result.code));
        await sendAlert(platform, alertFn(platform, result.error || result.code), postId);
      } else {
        console.log(`[PUBLISHED] ${slot.id} -> ${platform}`);
      }
    }

    if (!dryRun) doneToday.add(slot.id);
  }

  runnerState.completedSlots[now.dateStr] = Array.from(doneToday);
  writeRunnerState(runnerState);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
