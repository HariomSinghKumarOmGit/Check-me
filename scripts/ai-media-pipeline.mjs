/**
 * Free Cloud AI + Multi-Media Pipeline:
 *   Groq API (primary) -> Gemini API (fallback) -> Pollinations.ai (image generation ONLY)
 *   + Real YouTube live stream thumbnails + Cloud timelapse clip keyframes (ffmpeg)
 *   + Clean Python Pillow gallery framing (ZERO pill badges / tags)
 */

import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { sanitizePublicText } from "./social-config.mjs";

const GROQ_MODELS = [
  process.env.GROQ_MODEL || "",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
].filter(Boolean);

const DEFAULT_CLOUD_CLIP_URL =
  process.env.CLOUD_CLIP_URL ||
  "https://github.com/HariomSinghKumarOmGit/Check-me/releases/download/daily-clip/recap-clip.mp4";

function extractJsonObject(raw = "") {
  const s = String(raw || "").trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : s;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(candidate.slice(start, end + 1));
    } catch {}
  }
  return null;
}

async function callGroq(promptText, apiKey) {
  for (const model of [...new Set(GROQ_MODELS)]) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content:
                "You are a concise editorial social writer and art director. Return ONLY strict JSON with keys: caption, headline, imagePrompt. Never include city names, college names, emails, or hype spam. Any character in imagePrompt MUST be a small, cute stylized cartoon/chibi/storybook boy mascot character (charming tiny illustrated mascot wearing round glasses, oversized headphones, and a cozy hoodie at a laptop desk — clearly NOT a real person, NOT a portrait of the creator, NOT photorealistic, NOT an adult man, NOT a female character). Strictly wholesome, clean, and professional.",
            },
            { role: "user", content: promptText },
          ],
          temperature: 0.7,
          max_tokens: 450,
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        console.warn(`Groq model ${model} failed (${res.status}): ${errBody.slice(0, 140)}`);
        continue;
      }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || "";
      const parsed = extractJsonObject(text);
      if (parsed?.caption && parsed?.imagePrompt) {
        return { ...parsed, provider: `groq:${model}` };
      }
    } catch (err) {
      console.warn(`Groq model ${model} error: ${err.message}`);
    }
  }
  return null;
}

async function callGemini(promptText, apiKey) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.7 },
        }),
        signal: AbortSignal.timeout(20000),
      }
    );
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.warn(`Gemini API failed (${res.status}): ${errBody.slice(0, 140)}`);
      return null;
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = extractJsonObject(text);
    if (parsed?.caption && parsed?.imagePrompt) {
      return { ...parsed, provider: "gemini:flash-lite" };
    }
  } catch (err) {
    console.warn(`Gemini error: ${err.message}`);
  }
  return null;
}

export async function generateCopyAndPrompt({
  contextText,
  style,
  dateStr,
  tone = "professional",
  groqApiKey = process.env.GROQ_API_KEY || "",
  geminiApiKey = process.env.GEMINI_API_KEY || "",
}) {
  const safeCtx = sanitizePublicText(contextText).slice(0, 600);
  const instruction = [
    `Date: ${dateStr}`,
    `Daily log context: ${safeCtx}`,
    `Tone: ${tone === "professional" ? "casual, slightly vague, confident humble-brag builder tone (job-safe, intriguing, never boastful cringe)" : "casual, slightly vague, effortless builder tone"}`,
    `Visual art style: ${style.label} — ${style.prompt}`,
    `Return JSON with exactly:`,
    `- "caption": 1 short casual, slightly vague humble-brag post about building cool systems (ML, Rust, live coding, custom automation tooling) in 2-4 short lines, max 240 chars so it fits LinkedIn & Bluesky cleanly, max 2 subtle hashtags like #buildinpublic.`,
    `- "headline": crisp 4-7 word poster headline (no quotes, no hashtags).`,
    `- "imagePrompt": vivid English prompt for Pollinations.ai (razor-sharp modern digital illustration, ultra-crisp clean linework, vibrant balanced lighting, modern aesthetic — NO blur, NO depth-of-field fuzz, NO vintage/grainy/old vibe, NO text, NO badges, NO watermarks). Depict a small, cute modern stylized cartoon boy character / mascot (expressive modern anime/chibi boy figure with short messy dark hair, round glasses, sleek headphones, and cozy hoodie working energetically at a modern laptop desk — clearly a boy, NOT a girl, NOT photorealistic, NOT an adult man), matching "${style.label}". Wholesome, clean, and professional.`,
  ].join("\n");

  let result = null;
  if (groqApiKey) result = await callGroq(instruction, groqApiKey);
  if (!result && geminiApiKey) result = await callGemini(instruction, geminiApiKey);

  if (result) {
    return {
      caption: sanitizePublicText(result.caption),
      headline: sanitizePublicText(result.headline || "Daily Build Log").slice(0, 56),
      imagePrompt: sanitizePublicText(result.imagePrompt).slice(0, 420),
      provider: result.provider,
    };
  }

  return {
    caption: sanitizePublicText(safeCtx),
    headline: `Build Log — ${dateStr}`,
    imagePrompt: sanitizePublicText(
      `razor-sharp modern 2D digital illustration of a small cute cartoon chibi boy character with short dark hair, round glasses, sleek headphones, and a dark hoodie working energetically at a clean modern laptop desk, crisp clean linework, vibrant balanced lighting, zero blur, no vintage grain, not a girl, not photorealistic, no text, no watermark`
    ),
    provider: "template-fallback",
  };
}

/**
 * Generates an image using ONLY Pollinations.ai (free, zero API key required).
 */
export async function generatePollinationsImage({
  prompt,
  outPath,
  width = 1200,
  height = 675,
  seed = Math.floor(Math.random() * 999999),
  apiKey = process.env.POLLINATIONS_API_KEY || "",
}) {
  const cleanPrompt = sanitizePublicText(prompt).slice(0, 420);
  const attempts = [
    { model: "flux", seed },
    { model: "", seed: seed + 17 },
  ];

  let lastErr = null;
  for (const att of attempts) {
    const params = new URLSearchParams({
      width: String(width),
      height: String(height),
      nologo: "true",
      seed: String(att.seed),
    });
    if (att.model) params.set("model", att.model);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?${params.toString()}`;
    const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
    try {
      let res = await fetch(url, { headers, signal: AbortSignal.timeout(45000) });
      if (res.status === 402 || res.status === 429) {
        const retrySec = Math.min(50, Math.max(3, Number(res.headers.get("retry-after") || "15")));
        console.log(`Pollinations cooldown (${res.status}) — waiting ${retrySec}s then retrying once...`);
        await new Promise((r) => setTimeout(r, (retrySec + 2) * 1000));
        res = await fetch(url, { headers, signal: AbortSignal.timeout(45000) });
      }
      const ct = res.headers.get("content-type") || "";
      if (!res.ok || !ct.startsWith("image/")) {
        const body = await res.text().catch(() => "");
        lastErr = new Error(`Pollinations returned ${res.status} (${ct}): ${body.slice(0, 140)}`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 5000) {
        lastErr = new Error(`Pollinations image too small (${buf.length} bytes)`);
        continue;
      }
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, buf);
      return { ok: true, path: outPath, bytes: buf.length, model: att.model || "default", contentType: ct };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Pollinations.ai image generation failed.");
}

export function polishCardWithPython({
  inputPath,
  outputPath,
  headline,
  subtext,
  dateStr,
  accent,
  bgTop,
  bgBottom,
  footerLeft = "@Daiylogs",
  clean = false,
}) {
  const scriptPath = path.resolve(process.cwd(), "scripts/polish-card.py");
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Missing ${scriptPath}`);
  }
  const args = [
    scriptPath,
    "--input", inputPath,
    "--output", outputPath,
    "--headline", headline || "Daily Build Log",
    "--subtext", subtext || "",
    "--date", dateStr || "",
    "--footer-left", footerLeft,
    "--accent", accent || "#d97706",
    "--bg-top", bgTop || "#0f172a",
    "--bg-bot", bgBottom || "#1e293b",
  ];
  if (clean) args.push("--clean");
  execFileSync("python3", args, { stdio: "pipe", timeout: 30000 });
  return outputPath;
}

async function fetchYouTubeThumb(videoId, outPath) {
  for (const variant of ["maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg"]) {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${variant}`, {
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 8000) continue; // skip YouTube placeholder 120x90 images
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, buf);
      return outPath;
    } catch {}
  }
  return null;
}

async function extractCloudClipFrames(outDir, maxFrames = 2) {
  try {
    const head = await fetch(DEFAULT_CLOUD_CLIP_URL, { method: "HEAD", signal: AbortSignal.timeout(8000) });
    if (!head.ok) return { frames: [], clipUrl: null };
    const len = Number(head.headers.get("content-length") || "0");
    if (len > 15 * 1024 * 1024) return { frames: [], clipUrl: null };

    const clipPath = path.join(outDir, "cloud-recap-clip.mp4");
    const res = await fetch(DEFAULT_CLOUD_CLIP_URL, { signal: AbortSignal.timeout(25000) });
    if (!res.ok) return { frames: [], clipUrl: null };
    fs.writeFileSync(clipPath, Buffer.from(await res.arrayBuffer()));

    // Read duration with ffprobe if available, else sample fixed timestamps
    let duration = 30;
    try {
      const d = execFileSync(
        "ffprobe",
        ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", clipPath],
        { stdio: "pipe", timeout: 10000 }
      ).toString().trim();
      if (Number(d) > 2) duration = Number(d);
    } catch {}

    const fracs = maxFrames === 1 ? [0.4] : [0.25, 0.7];
    const frames = [];
    for (let i = 0; i < fracs.length; i++) {
      const ts = Math.max(1, Math.floor(duration * fracs[i]));
      const outFrame = path.join(outDir, `clip-frame-${i + 1}.jpg`);
      try {
        execFileSync(
          "ffmpeg",
          ["-y", "-ss", String(ts), "-i", clipPath, "-frames:v", "1", "-q:v", "2", outFrame],
          { stdio: "ignore", timeout: 15000 }
        );
        if (fs.existsSync(outFrame) && fs.statSync(outFrame).size > 5000) {
          frames.push(outFrame);
        }
      } catch {}
    }
    return { frames, clipUrl: DEFAULT_CLOUD_CLIP_URL };
  } catch {
    return { frames: [], clipUrl: null };
  }
}

export async function buildCloudPostMedia({
  contextText,
  style,
  dateStr,
  outDir = path.resolve(process.cwd(), ".tmp-clips/cloud"),
  tone = "professional",
  seed,
  recentVideos = [],
  existingPollinationsPath = null,
}) {
  fs.mkdirSync(outDir, { recursive: true });
  const copy = await generateCopyAndPrompt({ contextText, style, dateStr, tone });

  const rawImagePath = existingPollinationsPath && fs.existsSync(existingPollinationsPath)
    ? existingPollinationsPath
    : path.join(outDir, `pollinations-${dateStr}-${style.id}.jpg`);
  const heroOutPath = path.join(outDir, `framed-${dateStr}-${style.id}.jpg`);

  let pollinationsModel = "cached";
  if (!(existingPollinationsPath && fs.existsSync(existingPollinationsPath))) {
    const imgRes = await generatePollinationsImage({
      prompt: copy.imagePrompt,
      outPath: rawImagePath,
      width: 1200,
      height: 675,
      seed,
    });
    pollinationsModel = imgRes.model;
  }

  const images = [];
  // 1. Clean hero Pollinations.ai artwork (ZERO badges)
  let heroFinal = rawImagePath;
  let polished = false;
  try {
    polishCardWithPython({
      inputPath: rawImagePath,
      outputPath: heroOutPath,
      headline: copy.headline,
      subtext: copy.caption.split("\n")[0].slice(0, 160),
      dateStr,
      accent: style.accent,
      bgTop: style.bgTop,
      bgBottom: style.bgBottom,
      footerLeft: "@Daiylogs",
      clean: false,
    });
    if (fs.existsSync(heroOutPath)) {
      heroFinal = heroOutPath;
      polished = true;
    }
  } catch (err) {
    console.warn(`Python polish skipped (${err.message}) — using raw Pollinations image.`);
  }
  images.push({ path: heroFinal, alt: copy.headline || `Daily build log — ${dateStr}` });

  // 2. Real YouTube live stream / VOD thumbnails (clean framed, zero text/badges, deduped by bytes)
  const seenHashes = new Set();
  try {
    seenHashes.add(crypto.createHash("sha256").update(fs.readFileSync(heroFinal)).digest("hex"));
  } catch {}
  for (const v of (recentVideos || []).slice(0, 4)) {
    if (!v?.videoId || images.length >= 4) continue;
    const rawThumb = path.join(outDir, `yt-${v.videoId}.jpg`);
    const got = await fetchYouTubeThumb(v.videoId, rawThumb);
    if (!got) continue;
    const thumbHash = crypto.createHash("sha256").update(fs.readFileSync(got)).digest("hex");
    if (seenHashes.has(thumbHash)) continue;
    seenHashes.add(thumbHash);
    const cleanThumb = path.join(outDir, `yt-${v.videoId}-framed.jpg`);
    try {
      polishCardWithPython({
        inputPath: got,
        outputPath: cleanThumb,
        accent: style.accent,
        bgTop: style.bgTop,
        bgBottom: style.bgBottom,
        clean: true,
      });
      images.push({ path: cleanThumb, alt: v.title || "Live stream snapshot" });
    } catch {
      images.push({ path: got, alt: v.title || "Live stream snapshot" });
    }
  }

  // 3. Keyframe stills extracted from the daily cloud timelapse clip (if fresh & ffmpeg installed)
  const clip = await extractCloudClipFrames(outDir, Math.max(0, 4 - images.length));
  for (let i = 0; i < clip.frames.length && images.length < 4; i++) {
    const cleanFrame = path.join(outDir, `clip-frame-${i + 1}-framed.jpg`);
    try {
      polishCardWithPython({
        inputPath: clip.frames[i],
        outputPath: cleanFrame,
        accent: style.accent,
        bgTop: style.bgTop,
        bgBottom: style.bgBottom,
        clean: true,
      });
      images.push({ path: cleanFrame, alt: `Live stream timelapse frame ${i + 1}` });
    } catch {
      images.push({ path: clip.frames[i], alt: `Live stream timelapse frame ${i + 1}` });
    }
  }

  return {
    ...copy,
    rawImagePath,
    polishedImagePath: heroFinal,
    images,
    clipUrl: clip.clipUrl,
    polished,
    imageBytes: fs.statSync(heroFinal).size,
    pollinationsModel,
    style,
  };
}
