/**
 * YouTube @Daiylogs Fast-Forward Timelapse Clipper
 *
 * Uses local or cloud-installed `yt-dlp` and `ffmpeg` to turn a YouTube
 * live stream / VOD into a crisp fast-forwarded recap MP4.
 *
 * Usage:
 *   node scripts/clip-youtube-stream.mjs \
 *     --url "https://www.youtube.com/watch?v=_NbiEyp2sME" \
 *     --speed 12 \
 *     --seconds 45 \
 *     --out "./out-clips/recap.mp4"
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const val = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
    args[key] = val;
  }
  return args;
}

function extractVideoId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1);
    return u.searchParams.get("v") || null;
  } catch {
    return null;
  }
}

async function markSupabaseClipped(videoId, status, note) {
  const sbUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!sbUrl || !sbKey || !videoId) return;
  try {
    await fetch(`${sbUrl}/rest/v1/stream_sessions?video_id=eq.${encodeURIComponent(videoId)}`, {
      method: "PATCH",
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ status, summary: note }),
    });
  } catch (err) {
    console.warn("Supabase update skipped:", err.message);
  }
}

async function fetchLatestYouTubeUrl(channelId) {
  if (!channelId) return "";
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return "";
    const xml = await res.text();
    const block = (xml.match(/<entry>([\s\S]*?)<\/entry>/) || [])[1];
    const videoId = block ? (block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1] : "";
    return videoId ? `https://www.youtube.com/watch?v=${videoId}` : "";
  } catch {
    return "";
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const channelId = args.channel || process.env.YOUTUBE_CHANNEL_ID || "UCHdJYclIMwOqThhvJrwD7FQ";
  let videoUrl = (args.url || process.env.VIDEO_URL || "").trim();
  const speed = Math.max(2, Math.min(64, parseInt(args.speed || process.env.SPEED_FACTOR || "12", 10) || 12));
  const clipSeconds = Math.max(10, Math.min(180, parseInt(args.seconds || process.env.CLIP_SECONDS || "38", 10) || 38));
  const maxSourceSeconds = speed * clipSeconds;

  if (!videoUrl) {
    console.log("No VIDEO_URL provided — checking latest video from YouTube RSS...");
    videoUrl = await fetchLatestYouTubeUrl(channelId);
  }

  if (!videoUrl || !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(videoUrl)) {
    console.error("Error: Provide a valid YouTube URL via --url, VIDEO_URL, or YOUTUBE_CHANNEL_ID.");
    process.exit(1);
  }

  const videoId = extractVideoId(videoUrl) || `clip-${Date.now()}`;
  const workDir = path.resolve(process.cwd(), ".tmp-clips");
  fs.mkdirSync(workDir, { recursive: true });

  const rawPath = path.join(workDir, `${videoId}-raw.mp4`);
  const outPath = path.resolve(args.out || process.env.OUT_PATH || path.join(workDir, `${videoId}-${speed}x.mp4`));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  console.log(`Downloading ${videoUrl} (max 720p, up to ${maxSourceSeconds}s source)...`);
  execFileSync(
    "yt-dlp",
    [
      "-f",
      "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[height<=720]",
      "--merge-output-format",
      "mp4",
      "--no-playlist",
      "--download-sections",
      `*0-${maxSourceSeconds}`,
      "-o",
      rawPath,
      videoUrl,
    ],
    { stdio: "inherit" }
  );

  console.log(`Rendering ${speed}x timelapse (${clipSeconds}s max) -> ${outPath}`);
  const ptsExpr = (1 / speed).toFixed(4);
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      rawPath,
      "-vf",
      `setpts=${ptsExpr}*PTS,scale=1280:-2:force_original_aspect_ratio=decrease`,
      "-an",
      "-t",
      String(clipSeconds),
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "26",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      outPath,
    ],
    { stdio: "inherit" }
  );

  // Clean up raw source file to save disk space
  try {
    fs.unlinkSync(rawPath);
  } catch {
    // ignore
  }

  const sizeMB = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
  console.log(`Done! Recap clip ready: ${outPath} (${sizeMB} MB)`);
  await markSupabaseClipped(videoId, "clipped", `${speed}x timelapse (${clipSeconds}s, ${sizeMB} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
