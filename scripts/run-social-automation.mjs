/**
 * Cloud Social Automation Worker (zero external dependencies, Node 22+).
 *
 * Runs via GitHub Actions cron:
 *   1. Reads `tracker_state` from Supabase.
 *   2. Watches your YouTube channel RSS feed for new Live/VOD sessions.
 *   3. Builds deterministic daily posts (or always-on evergreen fallback) from
 *      1st half log, 2nd half log, score/streak, and stream duration.
 *   4. Optionally polishes captions via Gemini free API (hybrid mode).
 *   5. Publishes to X (Twitter API v2) and LinkedIn Posts API when secrets exist.
 *   6. On ANY error: logs to Supabase `automation_alerts` + `automation_posts`
 *      AND dispatches an immediate FCM push notification to your phone.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import { buildCloudPostMedia } from "./ai-media-pipeline.mjs";
import { publishLinkedInApi } from "./linkedin-api.mjs";
import { ERROR_CODES, MAX_DAILY_GEMINI_API_CALLS, PAUSED_PLATFORMS, getStyleForDay, getUTCNow, sanitizePublicText } from "./social-config.mjs";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const FIREBASE_SA_RAW = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const X_ACCESS_TOKEN = process.env.X_USER_ACCESS_TOKEN || "";
const LINKEDIN_ACCESS_TOKEN = process.env.LINKEDIN_ACCESS_TOKEN || "";
const LINKEDIN_AUTHOR_URN = process.env.LINKEDIN_AUTHOR_URN || ""; // optional — auto-resolved via /v2/userinfo if omitted
const LINKEDIN_API_VERSION = process.env.LINKEDIN_API_VERSION || ""; // optional YYYYMM override
const BSKY_HANDLE = process.env.BSKY_HANDLE || "";
const BSKY_APP_PASSWORD = process.env.BSKY_APP_PASSWORD || "";
const DEVTO_API_KEY = process.env.DEVTO_API_KEY || "";
const YOUTUBE_CHANNEL_ID_ENV = process.env.YOUTUBE_CHANNEL_ID || "UCHdJYclIMwOqThhvJrwD7FQ";
const MODE = (process.env.AUTOMATION_MODE || "full").toLowerCase(); // full | streams | dry_run

const EVERGREEN_POSTS = [
  "Low-key built my own little ecosystem that tracks my days, clips my live coding streams, and ships updates while I stay heads-down.\n\nMost people talk about systems. I just wire them up and keep moving.\n\n#buildinpublic",
  "Quietly stacking ML, Rust, and weird automation experiments every single week.\n\nNo hype threads — just live sessions, custom tooling, and letting the output speak for itself.\n\n#buildinpublic",
  "Funny how much smoother life gets when you stop relying on motivation and start building your own infrastructure.\n\nTracking deep work, streaming the process, automating the boring parts. Rinse and repeat.\n\n#buildinpublic",
  "Somewhere between Rust compilers, ML experiments, and my own autonomous posting pipeline, I realized I prefer building the machine over explaining it.\n\nAnother quiet day of shipping.\n\n#buildinpublic",
  "People ask what I’m actually working on. Short answer: a bunch of interconnected tools that run my workflow, capture my live sessions, and keep me weirdly consistent.\n\nLong answer: still building it.\n\n#buildinpublic",
  "Not broadcasting every tiny move — just showing up, writing code, going live, and letting my custom systems handle the recap.\n\nConsistency hits different when you automate the friction out.\n\n#buildinpublic",
];


function base64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function supabaseGet(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase GET ${path} (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

async function supabaseUpsert(table, payload) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    console.warn(`Supabase upsert ${table} failed (${res.status}): ${await res.text()}`);
  }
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
  const jwt = `${header}.${claim}.${base64Url(signer.sign(sa.private_key))}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token || null;
}

async function sendErrorPush(title, body, platform) {
  if (!FIREBASE_SA_RAW) return;
  try {
    const sa = JSON.parse(FIREBASE_SA_RAW);
    const tokenRows = await supabaseGet("fcm_tokens?select=token");
    const tokens = (tokenRows || []).map((r) => r.token).filter(Boolean);
    if (tokens.length === 0) return;

    const accessToken = await getFirebaseAccessToken(sa);
    if (!accessToken) return;

    for (const token of tokens) {
      await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token,
            notification: { title, body },
            android: {
              priority: "high",
              notification: { channel_id: "check_me_errors_v2", sound: "check_me_error" },
            },
            data: { source: "automation_error", platform: String(platform) },
          },
        }),
      });
    }
  } catch (err) {
    console.warn("Failed to send FCM error push:", err.message);
  }
}

async function fetchLatestYouTubeVideos(channelId) {
  if (!channelId) return [];
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`YouTube RSS fetch failed (${res.status})`);
  const xml = await res.text();
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = entryRegex.exec(xml)) !== null && entries.length < 5) {
    const block = match[1];
    const videoId = (block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
    const title = (block.match(/<title>([^<]+)<\/title>/) || [])[1];
    const published = (block.match(/<published>([^<]+)<\/published>/) || [])[1];
    if (videoId && title) {
      entries.push({
        videoId,
        title: title.replace(/&amp;/g, "&").replace(/&quot;/g, '"'),
        url: `https://www.youtube.com/watch?v=${videoId}`,
        publishedAt: published || new Date().toISOString(),
      });
    }
  }
  return entries;
}

function buildDeterministicPost(rec, dateStr, alwaysOn) {
  const firstHalf = (rec.firstHalfLog || rec.syllabusNotes || "").trim();
  const secondHalf = (rec.secondHalfLog || rec.sittingNotes || "").trim();
  const streamMins = rec.streamMinutes || 0;
  const hasLog = Boolean(firstHalf || secondHalf || streamMins > 0 || rec.mlCompleted || rec.rustCompleted);

  if (!hasLog && alwaysOn) {
    const slotBucket = Math.floor(Date.now() / (3 * 3600 * 1000));
    const idx = Math.abs(slotBucket) % EVERGREEN_POSTS.length;
    return { text: EVERGREEN_POSTS[idx], isEvergreen: true };
  }

  const lines = [
    `Daily Build Log — ${dateStr}`,
    "",
    firstHalf ? `1st half: ${firstHalf}` : "",
    secondHalf ? `2nd half: ${secondHalf}` : "",
    streamMins > 0
      ? `Stream: ${Math.floor(streamMins / 60)}h ${streamMins % 60}m${rec.streamSummary ? ` — ${rec.streamSummary}` : ""}`
      : "",
    "",
    "#buildinpublic",
  ].filter(Boolean);

  return { text: lines.join("\n"), isEvergreen: false };
}

async function polishCaptionWithGemini(rawText, automation, dateStr) {
  if (!GEMINI_API_KEY) return sanitizePublicText(rawText);
  // Enforce strict daily Gemini API free-tier cap (rest uses Chrome Gemini 9326 on Mac)
  const usage = automation.geminiApiUsage || { date: dateStr, count: 0 };
  const used = usage.date === dateStr ? usage.count || 0 : 0;
  if (used >= MAX_DAILY_GEMINI_API_CALLS) {
    console.log(`Gemini API cap reached (${used}/${MAX_DAILY_GEMINI_API_CALLS}) — using zero-API template.`);
    return sanitizePublicText(rawText);
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Make this concise, authentic, casual American English (no city/college names, no hashtag spam, under 265 chars):\n\n${rawText}`,
                },
              ],
            },
          ],
        }),
      }
    );
    if (!res.ok) {
      if (res.status === 429) {
        const alert = ERROR_CODES.GEMINI_API_EXHAUSTED();
        await sendErrorPush(alert.title, alert.message, "gemini");
      }
      return sanitizePublicText(rawText);
    }
    const data = await res.json();
    automation.geminiApiUsage = { date: dateStr, count: used + 1 };
    const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return sanitizePublicText(out || rawText);
  } catch {
    return sanitizePublicText(rawText);
  }
}

async function publishToBluesky(text, images = [], imageAlt = "Daily build log visual") {
  if (!BSKY_HANDLE || !BSKY_APP_PASSWORD) {
    return { skipped: true, reason: "BSKY_HANDLE or BSKY_APP_PASSWORD not configured" };
  }
  const session = await fetch("https://bsky.social/xrpc/com.atproto.server.createSession", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: BSKY_HANDLE, password: BSKY_APP_PASSWORD }),
  }).then((r) => r.json());
  if (!session?.accessJwt || !session?.did) throw new Error("Bluesky auth failed");

  const list = Array.isArray(images)
    ? images.map((i) => (typeof i === "string" ? { path: i, alt: imageAlt } : i))
    : images
      ? [{ path: images, alt: imageAlt }]
      : [];
  const uploadedImages = [];
  let mediaFallback = false;
  for (const img of list.filter((i) => i?.path && fs.existsSync(i.path)).slice(0, 4)) {
    try {
      const bytes = fs.readFileSync(img.path);
      const mime = img.path.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
      const upRes = await fetch("https://bsky.social/xrpc/com.atproto.repo.uploadBlob", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessJwt}`,
          "Content-Type": mime,
        },
        body: bytes,
      });
      if (upRes.ok) {
        const upData = await upRes.json();
        if (upData?.blob) {
          uploadedImages.push({
            alt: sanitizePublicText(img.alt || imageAlt).slice(0, 200),
            image: upData.blob,
          });
        }
      } else {
        mediaFallback = true;
        console.warn(`Bluesky uploadBlob failed (${upRes.status})`);
      }
    } catch (err) {
      mediaFallback = true;
      console.warn(`Bluesky uploadBlob error (${err.message})`);
    }
  }

  const embed = uploadedImages.length > 0
    ? { $type: "app.bsky.embed.images", images: uploadedImages }
    : null;
  const record = {
    text: sanitizePublicText(text).slice(0, 300),
    createdAt: new Date().toISOString(),
    ...(embed ? { embed } : {}),
  };
  const res = await fetch("https://bsky.social/xrpc/com.atproto.repo.createRecord", {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessJwt}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      repo: session.did,
      collection: "app.bsky.feed.post",
      record,
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Bluesky API (${res.status}): ${body.slice(0, 200)}`);
  return {
    id: JSON.parse(body)?.uri || null,
    imageCount: uploadedImages.length,
    hasImage: uploadedImages.length > 0,
    ...(mediaFallback ? { mediaFallback: true } : {}),
  };
}

async function publishToDevTo(text, dateStr) {
  if (!DEVTO_API_KEY) {
    return { skipped: true, reason: "DEVTO_API_KEY not configured" };
  }
  const res = await fetch("https://dev.to/api/articles", {
    method: "POST",
    headers: { "api-key": DEVTO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      article: {
        title: `Daily Build Log — ${dateStr}`,
        body_markdown: sanitizePublicText(text),
        published: true,
        tags: ["buildinpublic", "learning", "productivity"],
      },
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Dev.to API (${res.status}): ${body.slice(0, 200)}`);
  return { id: String(JSON.parse(body)?.id || "") };
}

async function publishToX(text) {
  if (!X_ACCESS_TOKEN) return { skipped: true, reason: "X_USER_ACCESS_TOKEN not configured" };
  const res = await fetch("https://api.twitter.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${X_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: text.slice(0, 280) }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`X API (${res.status}): ${body.slice(0, 240)}`);
  const data = JSON.parse(body);
  return { id: data?.data?.id || null };
}

async function publishToLinkedIn(text, images = [], imageAlt = "Daily build log visual") {
  return publishLinkedInApi(text, {
    accessToken: LINKEDIN_ACCESS_TOKEN,
    authorUrn: LINKEDIN_AUTHOR_URN,
    apiVersion: LINKEDIN_API_VERSION,
    images,
    imageAlt,
  });
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.log("Skipping: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set.");
    return;
  }

  const utc = getUTCNow();
  const dateStr = utc.istDateStr;
  const iso = utc.iso;
  const rows = await supabaseGet("tracker_state?id=eq.primary&select=state,passcode&limit=1");
  const state = rows?.[0]?.state || {};
  const passcode = rows?.[0]?.passcode || "TRACKER-2026";
  const automation = state.automation || { enabled: true, alwaysOnFallback: true, hybridGeminiCaptions: true, platforms: { x: false, linkedin: true, youtube: true, reddit: true, substack: true }, posts: [], alerts: [], streams: [] };
  const rec = state?.dailyRecords?.[dateStr] || {};

  // 1. Watch YouTube Channel RSS for new live streams / VODs
  const channelId = automation.youtubeChannelId || YOUTUBE_CHANNEL_ID_ENV;
  let recentVideos = [];
  if (automation.platforms?.youtube && channelId) {
    try {
      const videos = await fetchLatestYouTubeVideos(channelId);
      recentVideos = videos;
      const existingIds = new Set((automation.streams || []).map((s) => s.videoId).filter(Boolean));
      for (const v of videos) {
        if (existingIds.has(v.videoId)) continue;
        const entry = {
          id: `yt-${v.videoId}`,
          videoId: v.videoId,
          title: v.title,
          url: v.url,
          startedAt: v.publishedAt,
          durationMinutes: 0,
          speedFactor: automation.defaultClipSpeed || 12,
          clipTargetSeconds: automation.defaultClipDurationSec || 45,
          status: "detected",
        };
        automation.streams = [entry, ...(automation.streams || [])].slice(0, 30);
        await supabaseUpsert("stream_sessions", {
          id: entry.id,
          video_id: entry.videoId,
          title: entry.title,
          url: entry.url,
          started_at: entry.startedAt,
          duration_minutes: entry.durationMinutes,
          speed_factor: entry.speedFactor,
          clip_target_seconds: entry.clipTargetSeconds,
          status: entry.status,
        });
      }
      console.log(`Checked YouTube RSS (${channelId}): ${videos.length} recent video(s).`);
    } catch (err) {
      console.warn("YouTube watcher error:", err.message);
      const alert = {
        id: `alert-yt-${Date.now()}`,
        platform: "youtube",
        title: "YouTube Watcher Error",
        message: err.message,
        createdAt: iso,
        read: false,
      };
      automation.alerts = [alert, ...(automation.alerts || [])].slice(0, 40);
      await supabaseUpsert("automation_alerts", {
        id: alert.id,
        platform: alert.platform,
        title: alert.title,
        message: alert.message,
        read: false,
        created_at: iso,
      });
      await sendErrorPush(alert.title, alert.message, "youtube");
    }
  }

  if (MODE === "streams" || !automation.enabled) {
    automation.lastRunAt = iso;
    state.automation = automation;
    await supabaseUpsert("tracker_state", { id: "primary", passcode, state, updated_at: iso });
    console.log(`Done (mode=${MODE}, enabled=${automation.enabled}).`);
    return;
  }

  // 2. Build daily post + Pollinations.ai artwork + live stream thumbnails + clip stills
  //    (ALL framed cleanly by Python Pillow with ZERO badges)
  const built = buildDeterministicPost(rec, dateStr, automation.alwaysOnFallback !== false);
  const style = getStyleForDay(utc.dayOfYear);
  const fallbackStreamVideos = recentVideos.length
    ? recentVideos
    : (automation.streams || []).slice(0, 2).filter((s) => s?.videoId);
  let media = null;
  let finalText = sanitizePublicText(built.text);
  if (MODE !== "dry_run") {
    try {
      media = await buildCloudPostMedia({
        contextText: built.text,
        style,
        dateStr,
        tone: "professional",
        recentVideos: fallbackStreamVideos,
      });
      finalText = sanitizePublicText(media.caption || built.text);
      console.log(
        `Media ready via ${media.provider} + pollinations(${media.pollinationsModel}) + ${media.images.length} image(s) (python=${media.polished})`
      );
    } catch (err) {
      console.warn(`Cloud AI media skipped (${err.message}) — falling back to text-only.`);
      finalText = sanitizePublicText(
        automation.hybridGeminiCaptions && GEMINI_API_KEY
          ? await polishCaptionWithGemini(built.text, automation, dateStr)
          : built.text
      );
    }
  } else if (automation.hybridGeminiCaptions && GEMINI_API_KEY) {
    finalText = sanitizePublicText(await polishCaptionWithGemini(built.text, automation, dateStr));
  }

  const utcHour = Number(utc.hhmm.slice(0, 2));
  const publishedTodayCount = (platform) =>
    (automation.posts || []).filter(
      (p) => p.platform === platform && p.date === dateStr && p.status === "published"
    ).length;

  const linkedInCount = publishedTodayCount("linkedin");
  const blueskyCount = publishedTodayCount("bluesky");
  const alreadyPostedDevToToday = publishedTodayCount("devto") > 0;
  const forceAll = process.env.FORCE_POST === "true";

  // Catch-up windows so GitHub Actions cron delays (1-4h late) never silently skip LinkedIn or Dev.to:
  //   LinkedIn target: 1 after 03:00 UTC (08:30 IST), 2 after 09:00 UTC (14:30 IST), 3 after 14:00 UTC (19:30 IST)
  const linkedInTarget = utcHour >= 14 ? 3 : utcHour >= 9 ? 2 : utcHour >= 3 ? 1 : 0;
  const isLinkedInDue = linkedInCount < Math.min(3, linkedInTarget);
  const isBlueskyDue = blueskyCount < 5;
  const isDevToDue = Boolean(DEVTO_API_KEY && new Date().getUTCDay() === 0 && !alreadyPostedDevToToday);

  // 3. Publish to enabled cloud API platforms (X paused while temporary bot label clears)
  //    Daily targets: LinkedIn 3x/day, Bluesky 5x/day, Dev.to 1x/Sunday (catch-up any hour).
  const mediaImages = media?.images || [];
  const imageAlt = media?.headline || `Daily build log — ${dateStr}`;
  const targets = [
    { platform: "x", enabled: !PAUSED_PLATFORMS.has("x") && Boolean(automation.platforms?.x), fn: publishToX },
    {
      platform: "linkedin",
      enabled:
        !PAUSED_PLATFORMS.has("linkedin") &&
        Boolean(automation.platforms?.linkedin) &&
        (forceAll || isLinkedInDue),
      fn: (t) => publishToLinkedIn(t, mediaImages, imageAlt),
    },
    {
      platform: "bluesky",
      enabled:
        !PAUSED_PLATFORMS.has("bluesky") &&
        automation.platforms?.bluesky !== false &&
        Boolean(BSKY_HANDLE && BSKY_APP_PASSWORD) &&
        (forceAll || isBlueskyDue),
      fn: (t) => publishToBluesky(t, mediaImages, imageAlt),
    },
    {
      platform: "devto",
      enabled:
        !PAUSED_PLATFORMS.has("devto") &&
        (forceAll ? Boolean(DEVTO_API_KEY && !alreadyPostedDevToToday) : isDevToDue),
      fn: (t) => publishToDevTo(t, dateStr),
    },
  ];
  console.log(
    `Schedule check (UTC hour=${utcHour}): linkedin=${linkedInCount}/3 (target=${linkedInTarget}, due=${isLinkedInDue}), bluesky=${blueskyCount}/5 (due=${isBlueskyDue}), devto=${alreadyPostedDevToToday ? 1 : 0}/1 (due=${isDevToDue})`
  );

  for (const target of targets) {
    if (!target.enabled) continue;
    const hourTag = new Date().toISOString().slice(11, 13);
    const postId = `${dateStr}-${hourTag}-${target.platform}-auto`;
    if (MODE === "dry_run") {
      console.log(`[DRY RUN] ${target.platform}:\n${finalText}`);
      continue;
    }

    try {
      const result = await target.fn(finalText);
      const status = result?.skipped ? "scheduled" : "published";
      const post = {
        id: postId,
        date: dateStr,
        platform: target.platform,
        preset: automation.activePreset || "builder_log",
        content: finalText,
        isEvergreen: built.isEvergreen,
        status,
        attempts: 1,
        scheduledFor: iso,
        publishedAt: status === "published" ? iso : undefined,
        externalId: result?.id || undefined,
      };
      automation.posts = [
        post,
        ...(automation.posts || []).filter((p) => p.id !== postId),
      ].slice(0, 60);
      await supabaseUpsert("automation_posts", {
        id: post.id,
        date: post.date,
        platform: post.platform,
        preset: post.preset,
        content: post.content,
        is_evergreen: built.isEvergreen,
        status: post.status,
        attempts: post.attempts,
        external_id: post.externalId || null,
        scheduled_for: iso,
        published_at: post.publishedAt || null,
        updated_at: iso,
      });
      console.log(`${target.platform}: ${status}${result?.reason ? ` (${result.reason})` : ""}`);
      if (result?.skipped && result?.reason) {
        const alert = {
          id: `alert-skip-${target.platform}-${Date.now()}`,
          platform: target.platform,
          title: `${target.platform.toUpperCase()} Skipped (Missing Secret)`,
          message: result.reason,
          postId,
          createdAt: iso,
          read: false,
        };
        automation.alerts = [alert, ...(automation.alerts || [])].slice(0, 40);
        await supabaseUpsert("automation_alerts", {
          id: alert.id,
          platform: alert.platform,
          title: alert.title,
          message: alert.message,
          post_id: postId,
          read: false,
          created_at: iso,
        });
      }
    } catch (err) {
      const errMsg = err.message || String(err);
      const prev = (automation.posts || []).find((p) => p.id === postId);
      const attempts = (prev?.attempts || 0) + 1;
      const status = attempts >= 3 ? "dead_letter" : "failed";
      const post = {
        id: postId,
        date: dateStr,
        platform: target.platform,
        preset: automation.activePreset || "builder_log",
        content: finalText,
        isEvergreen: built.isEvergreen,
        status,
        attempts,
        errorMessage: errMsg,
        scheduledFor: iso,
      };
      const alert = {
        id: `alert-${target.platform}-${Date.now()}`,
        platform: target.platform,
        title: `${target.platform.toUpperCase()} Auto-Post Failed`,
        message: errMsg,
        postId,
        createdAt: iso,
        read: false,
      };
      automation.posts = [post, ...(automation.posts || []).filter((p) => p.id !== postId)].slice(0, 60);
      automation.alerts = [alert, ...(automation.alerts || [])].slice(0, 40);

      await supabaseUpsert("automation_posts", {
        id: post.id,
        date: post.date,
        platform: post.platform,
        preset: post.preset,
        content: post.content,
        is_evergreen: built.isEvergreen,
        status: post.status,
        attempts: post.attempts,
        error_message: errMsg,
        scheduled_for: iso,
        updated_at: iso,
      });
      await supabaseUpsert("automation_alerts", {
        id: alert.id,
        platform: alert.platform,
        title: alert.title,
        message: alert.message,
        post_id: postId,
        read: false,
        created_at: iso,
      });
      await sendErrorPush(alert.title, errMsg, target.platform);
      console.error(`${target.platform} FAILED (attempt ${attempts}): ${errMsg}`);
    }
  }

  automation.lastRunAt = iso;
  state.automation = automation;
  await supabaseUpsert("tracker_state", { id: "primary", passcode, state, updated_at: iso });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
