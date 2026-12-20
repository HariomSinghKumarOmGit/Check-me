/**
 * Media Pipeline — Zero-API-Waste Visuals, 9:16 Animated Reels, Calm Music & Auto-Cleanup
 *
 * Features:
 *   1. Generates 3 copyright-free procedural calm/lo-fi/inspirational tracks via ffmpeg
 *      (or automatically picks any royalty-free .mp3/.m4a dropped into `assets/music/`).
 *   2. Renders minimal, editorial HTML/CSS framed PNG cards (embedding real stream frame
 *      or Chrome Gemini restyled art) via headless Chrome.
 *   3. Renders auto-speed 16:9 timelapse (1280x720) AND 9:16 vertical reel (1080x1920)
 *      with centered framed video, top/bottom padding, animated slide-up + fade-in title,
 *      bottom progress bar, and 10% volume background music rotation.
 *   4. Auto-cleans temp media after full publish or 24h retention.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { MUSIC_MOODS, MUSIC_VOLUME, RETENTION_HOURS, getMusicForDay, getStyleForDay } from "./social-config.mjs";

const MUSIC_DIR = path.resolve(process.cwd(), "assets/music");
const TMP_ROOT = path.resolve(process.cwd(), ".tmp-clips");

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function findFontFile() {
  const candidates = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/System/Library/Fonts/SFNS.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
  ];
  return candidates.find((p) => fs.existsSync(p)) || "";
}

function escapeDrawtext(raw = "") {
  return String(raw)
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/%/g, "\\%")
    .replace(/\n/g, " ");
}

function escapeHtml(raw = "") {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates a warm, copyright-free procedural ambient/lo-fi audio track (AAC .m4a).
 */
export function ensureAmbientTrack(mood, durationSec = 45, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const [f1, f2, f3, f4] = mood.chordHz || [220, 261.63, 329.63, 392];
  // Slow breathing chord pad with subtle fifth harmonic & soft movement
  const expr =
    `0.16*(sin(2*PI*${f1}*t)+0.85*sin(2*PI*${f2}*t)+0.7*sin(2*PI*${f3}*t)+0.45*sin(2*PI*${f4}*t))` +
    `*(0.68+0.25*sin(2*PI*0.09*t))` +
    `+0.07*sin(2*PI*${f1 / 2}*t)*(0.75+0.25*sin(2*PI*0.05*t))` +
    `+0.025*sin(2*PI*${f3 * 2}*t)*pow(0.5+0.5*sin(2*PI*0.22*t),4)`;

  const fadeOutStart = Math.max(1, durationSec - 3.5);
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${expr}':s=44100:d=${durationSec}`,
      "-af",
      `lowpass=f=1350,aecho=0.8:0.88:240|420:0.25|0.18,afade=t=in:st=0:d=2.5,afade=t=out:st=${fadeOutStart}:d=3.5,pan=stereo|c0=c0|c1=c0`,
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      outPath,
    ],
    { stdio: "ignore" }
  );
  return outPath;
}

export function generateMusicSamples(outDir = path.join(TMP_ROOT, "music-samples"), durationSec = 25) {
  fs.mkdirSync(outDir, { recursive: true });
  return MUSIC_MOODS.map((mood) => {
    const outPath = path.join(outDir, `${mood.id}-sample.m4a`);
    ensureAmbientTrack(mood, durationSec, outPath);
    return { id: mood.id, label: mood.label, path: outPath, volumePercent: Math.round(MUSIC_VOLUME * 100) };
  });
}

export function pickBackgroundMusic(dayOfYear, durationSec) {
  // Prefer user-dropped royalty-free tracks in assets/music/ if available
  if (fs.existsSync(MUSIC_DIR)) {
    const files = fs
      .readdirSync(MUSIC_DIR)
      .filter((f) => /\.(mp3|m4a|wav|aac)$/i.test(f))
      .sort();
    if (files.length > 0) {
      return {
        label: files[dayOfYear % files.length],
        path: path.join(MUSIC_DIR, files[dayOfYear % files.length]),
        custom: true,
      };
    }
  }
  const mood = getMusicForDay(dayOfYear);
  const trackPath = path.join(TMP_ROOT, "music-cache", `${mood.id}.m4a`);
  ensureAmbientTrack(mood, Math.max(durationSec + 2, 45), trackPath);
  return { label: mood.label, path: trackPath, custom: false };
}

/**
 * Renders a crisp, minimal editorial HTML/CSS framed PNG card using headless Chrome.
 */
export function renderFramedCardPng({
  imagePath,
  eyebrow = "DAILYLOGS · BUILD LOG",
  headline = "Exam Reset & Daily Grind",
  subtext = "Showing up even when the format changes.",
  badges = [],
  footerLeft = "@Daiylogs",
  footerRight = "",
  style,
  outPath,
  width = 1200,
  height = 675,
}) {
  const chromeBin = findChromeBinary();
  if (!chromeBin) throw new Error("Chrome binary not found for HTML/CSS card rendering.");

  const st = style || getStyleForDay(0);
  const imgDataUri =
    imagePath && fs.existsSync(imagePath)
      ? `data:image/${path.extname(imagePath).toLowerCase() === ".png" ? "png" : "jpeg"};base64,${fs.readFileSync(imagePath).toString("base64")}`
      : "";

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "SF Pro Display", "Segoe UI", sans-serif;
    background: linear-gradient(145deg, ${st.bgTop} 0%, ${st.bgBottom} 100%);
    color: #f4f4f5;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 34px;
  }
  .frame {
    width: 100%;
    height: 100%;
    border-radius: 26px;
    background: rgba(10, 10, 14, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 28px 60px rgba(0, 0, 0, 0.45);
    display: grid;
    grid-template-columns: ${imgDataUri ? "1.32fr 0.68fr" : "1fr"};
    overflow: hidden;
    position: relative;
  }
  .frame::before {
    content: "";
    position: absolute;
    top: 0; left: 0; right: 0; height: 3px;
    background: ${st.accent};
    opacity: 0.9;
  }
  .media {
    padding: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.25);
  }
  .media-inner {
    width: 100%;
    height: 100%;
    border-radius: 16px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.12);
    position: relative;
    background: #09090b;
  }
  .media-inner img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #09090b;
    display: block;
  }
  .style-tag {
    position: absolute;
    bottom: 12px;
    left: 12px;
    font-size: 11px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #e4e4e7;
    background: rgba(9, 9, 11, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.18);
    padding: 5px 10px;
    border-radius: 999px;
    backdrop-filter: blur(6px);
  }
  .copy {
    padding: 40px 36px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .eyebrow {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: ${st.accent};
    margin-bottom: 18px;
  }
  h1 {
    font-size: ${imgDataUri ? "38px" : "52px"};
    line-height: 1.08;
    letter-spacing: -0.025em;
    font-weight: 700;
    color: #fafafa;
    margin-bottom: 16px;
  }
  .sub {
    font-size: 18px;
    line-height: 1.48;
    color: #a1a1aa;
    font-weight: 400;
  }
  .badges {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 24px;
  }
  .badge {
    font-size: 12px;
    font-weight: 600;
    color: #e4e4e7;
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.12);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .footer {
    border-top: 1px solid rgba(255, 255, 255, 0.09);
    padding-top: 16px;
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: #71717a;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
</style>
</head>
<body>
  <div class="frame">
    ${imgDataUri ? `<div class="media"><div class="media-inner"><img src="${imgDataUri}" /><span class="style-tag">${escapeHtml(st.label)}</span></div></div>` : ""}
    <div class="copy">
      <div>
        <div class="eyebrow">${escapeHtml(eyebrow)}</div>
        <h1>${escapeHtml(headline)}</h1>
        <p class="sub">${escapeHtml(subtext)}</p>
        ${badges.length ? `<div class="badges">${badges.map((b) => `<span class="badge">${escapeHtml(b)}</span>`).join("")}</div>` : ""}
      </div>
      <div class="footer">
        <span>${escapeHtml(footerLeft)}</span>
        <span>${escapeHtml(footerRight)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;

  const tmpHtml = path.join(TMP_ROOT, `card-${Date.now()}-${Math.floor(Math.random() * 1e4)}.html`);
  fs.mkdirSync(path.dirname(tmpHtml), { recursive: true });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(tmpHtml, html, "utf8");

  try {
    execFileSync(
      chromeBin,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        `--window-size=${width},${height}`,
        `--screenshot=${outPath}`,
        `file://${tmpHtml}`,
      ],
      { stdio: "ignore", timeout: 25000 }
    );
  } finally {
    try {
      fs.unlinkSync(tmpHtml);
    } catch {}
  }
  return outPath;
}

export function getVideoDurationSec(videoPath) {
  const raw = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", videoPath],
    { encoding: "utf8" }
  ).trim();
  return Math.max(1, parseFloat(raw) || 60);
}

/**
 * Builds BOTH:
 *   - 16:9 fast-forward timelapse (1280x720) with 10% calm music
 *   - 9:16 vertical reel (1080x1920) with centered framed video, top/bottom padding,
 *     animated slide-up + fade-in title header, progress bar, and 10% calm music
 */
export function buildRecapVideos({
  sourceVideoPath,
  titleText = "7H Reset Stream",
  subtitleText = "DLCD & DS Prep",
  targetSeconds = 38,
  dayOfYear = 0,
  outDir = path.join(TMP_ROOT, "out"),
}) {
  fs.mkdirSync(outDir, { recursive: true });
  const duration = getVideoDurationSec(sourceVideoPath);
  const startOffset = duration > 600 ? 240 : 0; // skip setup/YouTube Studio intro when long
  const usable = Math.max(30, duration - startOffset);
  const speed = Math.max(1, usable / targetSeconds);
  const ptsFactor = (1 / speed).toFixed(5);
  const music = pickBackgroundMusic(dayOfYear, targetSeconds);
  const font = findFontFile();
  const fontArg = font ? `:fontfile='${escapeDrawtext(font)}'` : "";
  const style = getStyleForDay(dayOfYear);

  const landscapeOut = path.join(outDir, `recap-16x9-${Date.now()}.mp4`);
  const verticalOut = path.join(outDir, `reel-9x16-${Date.now()}.mp4`);

  // 1. 16:9 Timelapse with 10% calm music
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      String(startOffset),
      "-i",
      sourceVideoPath,
      "-stream_loop",
      "-1",
      "-i",
      music.path,
      "-filter_complex",
      `[0:v]setpts=${ptsFactor}*PTS,fps=30,scale=1280:-2:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=#09090b[v];[1:a]volume=${MUSIC_VOLUME},afade=t=in:st=0:d=1.5,afade=t=out:st=${Math.max(1, targetSeconds - 2)}:d=2[a]`,
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-t",
      String(targetSeconds),
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "27",
      "-maxrate",
      "2M",
      "-bufsize",
      "4M",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      "-movflags",
      "+faststart",
      landscapeOut,
    ],
    { stdio: "ignore" }
  );

  // 2. 9:16 Vertical Reel (1080x1920): blurred padded background, centered framed video,
  //    animated slide-up + fade-in title header above, subtle @Daiylogs tag & progress bar below
  const hexAccent = style.accent.replace("#", "0x");
  const drawTitle =
    `drawtext=${fontArg.replace(/^:/, "")}${fontArg ? ":" : ""}text='${escapeDrawtext(titleText)}':fontcolor=white:fontsize=62:` +
    `x=(w-text_w)/2:y='if(lt(t,0.7),470-48*(1-pow(1-t/0.7,3)),422)':` +
    `alpha='if(lt(t,0.6),t/0.6,1)'`;
  const drawSub =
    `drawtext=${fontArg.replace(/^:/, "")}${fontArg ? ":" : ""}text='${escapeDrawtext(subtitleText)}':fontcolor=0xD4D4D8:fontsize=30:` +
    `x=(w-text_w)/2:y='if(lt(t,0.9),530-28*(1-pow(1-t/0.9,3)),502)':` +
    `alpha='if(lt(t,0.2),0,if(lt(t,0.9),(t-0.2)/0.7,1))'`;
  const drawFooter =
    `drawtext=${fontArg.replace(/^:/, "")}${fontArg ? ":" : ""}text='@Daiylogs':fontcolor=0xA1A1AA:fontsize=28:x=(w-text_w)/2:y=1385`;

  const vfVertical =
    `[0:v]setpts=${ptsFactor}*PTS,fps=30,split=2[bg][fg];` +
    `[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=28:4,eq=brightness=-0.28:saturation=0.75[bg2];` +
    `[fg]scale=1000:-2,pad=1016:580:(ow-iw)/2:(oh-ih)/2:color=#18181b[fg2];` +
    `[bg2][fg2]overlay=(W-w)/2:(H-h)/2,` +
    `drawbox=x=42:y=566:w=996:h=4:color=${hexAccent}@0.85:t=fill,` +
    `${drawTitle},${drawSub},${drawFooter},` +
    `drawbox=x=42:y=1455:w=996:h=6:color=white@0.15:t=fill,` +
    `drawbox=x=42:y=1455:w='996*t/${targetSeconds}':h=6:color=${hexAccent}@0.95:t=fill[v];` +
    `[1:a]volume=${MUSIC_VOLUME},afade=t=in:st=0:d=1.5,afade=t=out:st=${Math.max(1, targetSeconds - 2)}:d=2[a]`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      String(startOffset),
      "-i",
      sourceVideoPath,
      "-stream_loop",
      "-1",
      "-i",
      music.path,
      "-filter_complex",
      vfVertical,
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-t",
      String(targetSeconds),
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "27",
      "-maxrate",
      "2.5M",
      "-bufsize",
      "5M",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      "-movflags",
      "+faststart",
      verticalOut,
    ],
    { stdio: "ignore" }
  );

  return {
    landscapePath: landscapeOut,
    verticalPath: verticalOut,
    speedFactor: Number(speed.toFixed(1)),
    durationSeconds: targetSeconds,
    music: music.label,
    style: style.label,
  };
}

/**
 * Deletes temp media files older than maxAgeHours (default 24h) or immediate when forceAll=true.
 */
export function cleanupMediaDir(dir = TMP_ROOT, maxAgeHours = RETENTION_HOURS, forceAll = false) {
  if (!fs.existsSync(dir)) return { deleted: 0 };
  const cutoff = Date.now() - maxAgeHours * 60 * 60 * 1000;
  let deleted = 0;

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "music-samples" && !forceAll) continue; // keep approval samples
        walk(full);
        try {
          if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
        } catch {}
      } else {
        try {
          const stat = fs.statSync(full);
          if (forceAll || stat.mtimeMs < cutoff) {
            fs.unlinkSync(full);
            deleted++;
          }
        } catch {}
      }
    }
  }
  walk(dir);
  return { deleted };
}

// CLI shortcut for generating music samples or testing card/cleanup
if (process.argv[1] && process.argv[1].endsWith("media-pipeline.mjs")) {
  const cmd = process.argv[2];
  if (cmd === "music-samples") {
    console.log(JSON.stringify(generateMusicSamples(), null, 2));
  } else if (cmd === "cleanup") {
    const hours = Number(process.argv[3] || RETENTION_HOURS);
    console.log(JSON.stringify(cleanupMediaDir(TMP_ROOT, hours, false)));
  } else {
    console.log("Usage: node scripts/media-pipeline.mjs [music-samples | cleanup [hours]]");
  }
}
