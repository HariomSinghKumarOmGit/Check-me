/**
 * Free Cloud AI + Media Pipeline (Groq -> Gemini fallback -> Pollinations.ai -> Python Pillow frame).
 *
 * - Text & image-prompt writer: Groq API (primary, ultra-fast) -> Gemini API (fallback) -> deterministic template
 * - Image generator: ONLY Pollinations.ai (100% free, zero API key)
 * - Card polisher: Python Pillow editorial framing (`scripts/polish-card.py`)
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { sanitizePublicText } from "./social-config.mjs";

const GROQ_MODELS = [
  process.env.GROQ_MODEL || "",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
].filter(Boolean);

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
  const tried = [];
  for (const model of [...new Set(GROQ_MODELS)]) {
    tried.push(model);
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
                "You are a concise editorial social writer and art director. Return ONLY strict JSON with keys: caption, headline, imagePrompt. Never include city names, college names, emails, or hype spam.",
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
    `Tone: ${tone === "professional" ? "authentic, crisp, job-safe builder tone" : "casual, concise builder tone"}`,
    `Visual art style: ${style.label} — ${style.prompt}`,
    `Return JSON with exactly:`,
    `- "caption": 1 short authentic build-in-public post (2-4 short lines, max 250 chars so it works on both LinkedIn & Bluesky, max 2 subtle hashtags like #buildinpublic).`,
    `- "headline": crisp 4-7 word poster headline (no quotes, no hashtags).`,
    `- "imagePrompt": vivid English prompt for Pollinations.ai (single cohesive visual style, NO conflicting styles, NO blurry bokeh, crisp sharp editorial composition) matching "${style.label}", with NO text/watermarks baked into the image.`,
  ].join("\n");

  let result = null;
  if (groqApiKey) {
    result = await callGroq(instruction, groqApiKey);
  }
  if (!result && geminiApiKey) {
    result = await callGemini(instruction, geminiApiKey);
  }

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
      `minimal editorial ${style.label} illustration of a cozy late-night developer study desk with laptop, notebook, warm lamp light, clean composition, no text, no watermark`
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
      // Respect Pollinations free-tier cooldown (1 image / 45s per IP) once automatically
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
  eyebrow,
  headline,
  subtext,
  badge,
  dateStr,
  accent,
  bgTop,
  bgBottom,
  footerLeft = "@Daiylogs",
}) {
  const scriptPath = path.resolve(process.cwd(), "scripts/polish-card.py");
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Missing ${scriptPath}`);
  }
  execFileSync(
    "python3",
    [
      scriptPath,
      "--input", inputPath,
      "--output", outputPath,
      "--eyebrow", eyebrow || "DAILYLOGS",
      "--headline", headline || "Daily Build Log",
      "--subtext", subtext || "",
      "--badge", badge || "POLLINATIONS.AI",
      "--date", dateStr || "",
      "--footer-left", footerLeft,
      "--accent", accent || "#d97706",
      "--bg-top", bgTop || "#0f172a",
      "--bg-bot", bgBottom || "#1e293b",
    ],
    { stdio: "pipe", timeout: 30000 }
  );
  return outputPath;
}

export async function buildCloudPostMedia({
  contextText,
  style,
  dateStr,
  outDir = path.resolve(process.cwd(), ".tmp-clips/cloud"),
  tone = "professional",
  seed,
}) {
  fs.mkdirSync(outDir, { recursive: true });
  const copy = await generateCopyAndPrompt({ contextText, style, dateStr, tone });

  const rawImagePath = path.join(outDir, `pollinations-${dateStr}-${style.id}.jpg`);
  const polishedImagePath = path.join(outDir, `framed-${dateStr}-${style.id}.jpg`);

  const imgRes = await generatePollinationsImage({
    prompt: copy.imagePrompt,
    outPath: rawImagePath,
    width: 1200,
    height: 675,
    seed,
  });

  let finalImagePath = rawImagePath;
  let polished = false;
  try {
    polishCardWithPython({
      inputPath: rawImagePath,
      outputPath: polishedImagePath,
      eyebrow: `DAILYLOGS · ${style.label}`,
      headline: copy.headline,
      subtext: copy.caption.split("\n")[0].slice(0, 160),
      badge: "POLLINATIONS.AI",
      dateStr,
      accent: style.accent,
      bgTop: style.bgTop,
      bgBottom: style.bgBottom,
      footerLeft: "@Daiylogs",
    });
    if (fs.existsSync(polishedImagePath)) {
      finalImagePath = polishedImagePath;
      polished = true;
    }
  } catch (err) {
    console.warn(`Python polish skipped (${err.message}) — using raw Pollinations image.`);
  }

  return {
    ...copy,
    rawImagePath,
    polishedImagePath: finalImagePath,
    polished,
    imageBytes: fs.statSync(finalImagePath).size,
    pollinationsModel: imgRes.model,
    style,
  };
}
