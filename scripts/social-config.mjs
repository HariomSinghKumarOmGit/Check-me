/**
 * Shared Configuration for Hybrid Social Automation Pipeline
 *
 * - 8-style art rotation for Chrome Gemini image restyling + local HTML/CSS cards
 * - Calm/inspirational music mood rotation (mixed at 8-12% volume)
 * - Smart daily IST schedule with randomized jitter (±5 to ±20 min)
 * - Privacy sanitizer (never leaks city, college, emails, or personal identifiers)
 * - Pre-coded FCM error alerts
 */

export const YOUTUBE_CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID || "UCHdJYclIMwOqThhvJrwD7FQ";
export const YOUTUBE_CHANNEL_HANDLE = process.env.YOUTUBE_CHANNEL_HANDLE || "@Daiylogs";
export const MAX_DAILY_GEMINI_API_CALLS = Number(process.env.MAX_DAILY_GEMINI_API_CALLS || 3);
export const MUSIC_VOLUME = 0.1; // 10% subtle background level (8-12% target)
export const RETENTION_HOURS = 24;

// Platforms intentionally paused from all automated posting (e.g., X temporary bot label cooldown).
export const PAUSED_PLATFORMS = new Set(["x"]);

export const CHROME_PROFILES = {
  x: { port: 9321, url: "https://x.com/home" },
  linkedin: { port: 9322, url: "https://www.linkedin.com/feed/" },
  youtube: { port: 9323, url: "https://www.youtube.com/@Daiylogs" },
  reddit: { port: 9324, url: "https://www.reddit.com/" },
  substack: { port: 9325, url: "https://substack.com/home" },
  gemini: { port: 9326, url: "https://gemini.google.com/app" },
  bluesky: { port: 9327, url: "https://bsky.app/" },
  devto: { port: 9328, url: "https://dev.to/new" },
  threads: { port: 9329, url: "https://www.threads.net/" },
  chatgpt: { port: 9331, url: "https://chatgpt.com/" },
};

export const ART_STYLES = [
  {
    id: "ukiyo-e",
    label: "Japanese Ukiyo-e Woodblock",
    accent: "#d97706",
    bgTop: "#0f172a",
    bgBottom: "#1e293b",
    prompt:
      "Crisp Japanese Ukiyo-e woodblock illustration with subtle indigo, warm parchment, and muted vermilion accents. Depict a small cute cartoon boy mascot character (chibi/storybook editorial style, NOT a real person or portrait) with round glasses, short dark hair, cozy hoodie, and tiny laptop studying happily at a desk. Wholesome, clean, professional — no text or badges.",
  },
  {
    id: "pixel-art",
    label: "16-Bit Pixel Art",
    accent: "#22d3ee",
    bgTop: "#090d16",
    bgBottom: "#162033",
    prompt:
      "Tasteful 16-bit indie-game pixel art with crisp lighting and cozy late-night desk colors. Depict a small cute pixel-art boy mascot character (tiny charming indie game sprite/mascot, NOT a real person) with round glasses, short dark hair, oversized headphones, hoodie, and laptop coding calmly. Wholesome, clean, professional — no cluttered neon slop or text.",
  },
  {
    id: "watercolor",
    label: "Minimal Watercolor & Ink",
    accent: "#38bdf8",
    bgTop: "#111827",
    bgBottom: "#1f2937",
    prompt:
      "Minimal architectural watercolor and fine ink sketch on matte textured paper. Depict a small cute storybook boy mascot character (adorable little illustrated mascot, NOT a real person or portrait) with round glasses, short dark hair, and neat casual sweater working calmly at a tidy laptop desk. Wholesome, calm, professional — no text.",
  },
  {
    id: "pop-art",
    label: "American Pop Art Halftone",
    accent: "#f43f5e",
    bgTop: "#18181b",
    bgBottom: "#27272a",
    prompt:
      "Clean modern American pop art with subtle halftone shading, crisp black ink outlines, and restrained primary accent colors. Depict a small cute cartoon boy mascot character (clean stylized mascot, NOT a real person or portrait) with round glasses, short dark hair, and cozy jacket focused on a laptop. Wholesome, professional poster look — no text.",
  },
  {
    id: "risograph",
    label: "Retro Risograph Print",
    accent: "#10b981",
    bgTop: "#0c1512",
    bgBottom: "#172621",
    prompt:
      "2-color retro risograph zine print (deep charcoal + teal/emerald + subtle warm grain). Depict a small cute cartoon boy mascot character (charming little editorial mascot, NOT a real person) with round glasses, short dark hair, and hoodie working at a laptop desk. Quiet, wholesome, professional editorial layout — no text.",
  },
  {
    id: "anime-dusk",
    label: "Lofi Anime Dusk",
    accent: "#a78bfa",
    bgTop: "#121024",
    bgBottom: "#231e3d",
    prompt:
      "Serene, cinematic Studio-Ghibli-inspired lofi anime illustration with soft dusk lamp light and muted lavender-blue shadows. Depict a small cute cartoon/chibi boy mascot character (charming little illustrated mascot, NOT a real person or adult portrait) with round glasses, short dark hair, oversized headphones, and cozy hoodie studying calmly at a laptop desk. Wholesome, professional vibe — no text.",
  },
  {
    id: "blueprint",
    label: "Engineering Blueprint Sketch",
    accent: "#60a5fa",
    bgTop: "#0a192f",
    bgBottom: "#112240",
    prompt:
      "Refined technical engineering blueprint illustration with delicate white/cyan linework over deep drafting navy. Depict a small cute stylized boy mascot character (clean flat/chibi editorial mascot, NOT a real person or portrait) with round glasses, short dark hair, and cozy hoodie working at a laptop desk. Wholesome, clean geometric aesthetic, professional — no text.",
  },
  {
    id: "retro-zine",
    label: "Editorial Collage Zine",
    accent: "#eab308",
    bgTop: "#141414",
    bgBottom: "#222222",
    prompt:
      "Minimal monochrome editorial zine poster with warm paper grain and one restrained mustard-yellow accent. Depict a small cute cartoon boy mascot character (charming little editorial mascot, NOT a real person or portrait) with round glasses, short dark hair, and hoodie focused on a laptop at a tidy desk. Wholesome, professional composition — no text.",
  },
];

export const MUSIC_MOODS = [
  { id: "calm-lofi", label: "Calm Lo-Fi Drift", tempo: "slow", chordHz: [220, 261.63, 329.63, 392] },
  { id: "warm-ambient", label: "Warm Study Ambient", tempo: "gentle", chordHz: [196, 246.94, 293.66, 369.99] },
  { id: "focus-rise", label: "Inspirational Focus Rise", tempo: "steady", chordHz: [261.63, 329.63, 392, 493.88] },
];

/**
 * Daily UTC schedule slots (referenced directly to the Universal Time clock;
 * randomized ±5–20 min jitter at runtime).
 * LinkedIn stays strictly professional (job-safe).
 * X / Reddit / Bluesky allow casual Gen-Z / internet builder slang.
 */
export const DAILY_SLOTS = [
  // Morning (08:30–10:30 IST)
  { id: "morning-x", timeUTC: "03:00", platforms: ["x"], kind: "morning", tone: "casual_genz" }, // 08:30 IST
  { id: "morning-bsky", timeUTC: "03:15", platforms: ["bluesky"], kind: "morning", tone: "casual_genz" }, // 08:45 IST
  { id: "morning-reddit", timeUTC: "03:30", platforms: ["reddit"], kind: "morning", tone: "casual_genz" }, // 09:00 IST
  { id: "morning-substack", timeUTC: "03:45", platforms: ["substack"], kind: "morning", tone: "chill_reflection" }, // 09:15 IST
  { id: "morning-linkedin", timeUTC: "05:00", platforms: ["linkedin"], kind: "morning", tone: "professional" }, // 10:30 IST

  // Midday (12:15–13:00 IST)
  { id: "midday-bsky", timeUTC: "06:45", platforms: ["bluesky"], kind: "midday_goal", tone: "casual_genz" }, // 12:15 IST
  { id: "midday-x", timeUTC: "07:00", platforms: ["x"], kind: "midday_goal", tone: "casual_genz" }, // 12:30 IST
  { id: "midday-reddit", timeUTC: "07:15", platforms: ["reddit"], kind: "midday_goal", tone: "casual_genz" }, // 12:45 IST
  { id: "midday-substack", timeUTC: "07:30", platforms: ["substack"], kind: "midday_goal", tone: "chill_reflection" }, // 13:00 IST

  // Afternoon (15:30–16:45 IST)
  { id: "afternoon-linkedin", timeUTC: "10:00", platforms: ["linkedin"], kind: "afternoon", tone: "professional" }, // 15:30 IST
  { id: "afternoon-x", timeUTC: "10:30", platforms: ["x"], kind: "afternoon", tone: "casual_genz" }, // 16:00 IST
  { id: "afternoon-bsky", timeUTC: "10:45", platforms: ["bluesky"], kind: "afternoon", tone: "casual_genz" }, // 16:15 IST
  { id: "afternoon-reddit", timeUTC: "11:00", platforms: ["reddit"], kind: "afternoon", tone: "casual_genz" }, // 16:30 IST
  { id: "afternoon-substack", timeUTC: "11:15", platforms: ["substack"], kind: "afternoon", tone: "chill_reflection" }, // 16:45 IST

  // Evening check-in & recaps (18:00–20:45 IST)
  { id: "checkin-alert", timeUTC: "12:30", platforms: [], kind: "checkin_push", tone: "prompt" }, // 18:00 IST
  { id: "evening-recap-substack", timeUTC: "14:15", platforms: ["substack"], kind: "recap_media", tone: "chill_reflection" }, // 19:45 IST
  { id: "evening-recap-x", timeUTC: "14:30", platforms: ["x"], kind: "recap_media", tone: "casual_genz" }, // 20:00 IST
  { id: "evening-recap-linkedin", timeUTC: "14:45", platforms: ["linkedin"], kind: "recap_media", tone: "professional" }, // 20:15 IST
  { id: "evening-shorts", timeUTC: "14:50", platforms: ["youtube_shorts"], kind: "shorts_reel", tone: "casual_genz" }, // 20:20 IST
  { id: "evening-recap-bsky", timeUTC: "15:00", platforms: ["bluesky"], kind: "recap_media", tone: "casual_genz" }, // 20:30 IST
  { id: "evening-recap-reddit", timeUTC: "15:15", platforms: ["reddit"], kind: "recap_media", tone: "casual_genz" }, // 20:45 IST

  // Night (22:45–23:10 IST)
  { id: "night-reddit", timeUTC: "17:15", platforms: ["reddit"], kind: "night_recap", tone: "casual_genz" }, // 22:45 IST
  { id: "night-bsky", timeUTC: "17:20", platforms: ["bluesky"], kind: "night", tone: "casual_genz" }, // 22:50 IST
  { id: "night-x", timeUTC: "17:30", platforms: ["x"], kind: "night", tone: "casual_genz" }, // 23:00 IST
  { id: "night-substack", timeUTC: "17:40", platforms: ["substack"], kind: "night", tone: "chill_reflection" }, // 23:10 IST
];

export const ERROR_CODES = {
  LOGIN_REQUIRED: (platform) => ({
    title: `${platform.toUpperCase()} needs sign-in`,
    message: `Open Live Boxes -> ${platform} -> Show Window to sign in again. Automated posting paused for this platform.`,
  }),
  CAPTCHA_CHALLENGE: (platform) => ({
    title: `${platform.toUpperCase()} verification check`,
    message: `${platform} asked for a human check/CAPTCHA. Automation stopped safely — open Show Window to finish it.`,
  }),
  GEMINI_WEB_FALLBACK: () => ({
    title: "Gemini Web unavailable — used local card",
    message: "Chrome Gemini (9326) hit login/limit or timeout, so your post shipped with a crisp local HTML/CSS framed card instead.",
  }),
  GEMINI_API_EXHAUSTED: () => ({
    title: "Gemini API quota cap reached",
    message: "Free Gemini API cap/quota reached for today. Pipeline switched to zero-API template mode + Chrome Gemini automatically.",
  }),
  REDDIT_FLAGGED: (title) => ({
    title: "Reddit post flagged or removed",
    message: `Reddit appears to have filtered/removed "${title}". Auto-posting to that subreddit paused — review in Live Boxes.`,
  }),
  MEDIA_UPLOAD_FAILED: (platform, reason) => ({
    title: `${platform.toUpperCase()} media upload failed`,
    message: `Could not attach video/images on ${platform}: ${reason}. Retrying within 24h before auto-cleanup.`,
  }),
  MISSING_DAILY_LOG: () => ({
    title: "Quick check-in: what did you do today?",
    message: "No new YouTube stream or log found yet. Tap to drop 2 lines in the app — I'll polish and schedule tonight's recap!",
  }),
};

// Block trackable personal location/college terms from leaking into public posts
const BLOCKED_PRIVACY_PATTERNS = [
  /\bnoida\b/gi,
  /\bgreater\s+noida\b/gi,
  /\bdelhi\s+ncr\b/gi,
  /\bggsipu\b/gi,
  /\bipu\b/gi,
  /\b[\w.-]+@[\w.-]+\.\w+\b/g,
  /\b\+?91[\s-]?\d{10}\b/g,
  /\bstream[\s_-]?key[:\s]*\S+/gi,
];

export function sanitizePublicText(raw = "") {
  let out = String(raw || "");
  for (const rx of BLOCKED_PRIVACY_PATTERNS) {
    out = out.replace(rx, "");
  }
  return out.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/**
 * Format an instant in a given IANA timezone using Intl.DateTimeFormat
 * (never hand-calculating fixed millisecond offsets).
 */
export function formatInTimeZone(d = new Date(), timeZone = "UTC") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(d);
  const m = {};
  for (const p of parts) m[p.type] = p.value;
  const rawHour = Number(m.hour || "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(m.minute || "0");
  const second = Number(m.second || "0");
  return {
    year: Number(m.year),
    month: Number(m.month),
    day: Number(m.day),
    dateStr: `${m.year}-${m.month}-${m.day}`,
    hour,
    minute,
    second,
    timeMinutes: hour * 60 + minute,
    hhmm: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    weekday: WEEKDAY_INDEX[m.weekday] ?? 0,
  };
}

/**
 * Primary clock helper anchored directly on the system Universal Time (UTC) clock.
 * Includes IST display/record-lookup fields derived via Intl.DateTimeFormat.
 */
export function getUTCNow(d = new Date()) {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = d.getUTCHours();
  const min = d.getUTCMinutes();
  const dayOfYear = Math.floor(
    (Date.UTC(yyyy, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(yyyy, 0, 0)) / 86400000
  );
  const ist = formatInTimeZone(d, "Asia/Kolkata");
  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    timeMinutes: hh * 60 + min,
    hhmm: `${String(hh).padStart(2, "0")}:${String(min).padStart(2, "0")}`,
    weekday: d.getUTCDay(), // 0 = Sun
    dayOfYear,
    iso: d.toISOString(),
    epochMs: d.getTime(),
    istDateStr: ist.dateStr,
    istHHMM: ist.hhmm,
    istTimeMinutes: ist.timeMinutes,
    istWeekday: ist.weekday,
  };
}

/**
 * Returns a date string (YYYY-MM-DD) in IST shifted by deltaDays from the UTC clock.
 */
export function getISTDateStrOffset(deltaDays = 0, d = new Date()) {
  const shifted = new Date(d.getTime() + deltaDays * 86400000);
  return formatInTimeZone(shifted, "Asia/Kolkata").dateStr;
}

/**
 * IST view derived directly from the system UTC clock via Intl.DateTimeFormat
 * (zero manual +5.5h arithmetic).
 */
export function getISTNow(d = new Date()) {
  const ist = formatInTimeZone(d, "Asia/Kolkata");
  const dayOfYear = Math.floor(
    (Date.UTC(ist.year, ist.month - 1, ist.day) - Date.UTC(ist.year, 0, 0)) / 86400000
  );
  return {
    dateStr: ist.dateStr,
    timeMinutes: ist.timeMinutes,
    hhmm: ist.hhmm,
    weekday: ist.weekday, // 0 = Sun
    dayOfYear,
    iso: d.toISOString(),
  };
}

export function getStyleForDay(dayOfYear) {
  return ART_STYLES[Math.abs(dayOfYear) % ART_STYLES.length];
}

export function getMusicForDay(dayOfYear) {
  return MUSIC_MOODS[Math.abs(dayOfYear) % MUSIC_MOODS.length];
}
