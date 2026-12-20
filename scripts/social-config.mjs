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
      "Restyle the uploaded real study/stream frame into a crisp Japanese Ukiyo-e woodblock print with subtle indigo, warm parchment, and muted vermilion accents. Keep the person's real face, glasses, hoodie, and laptop clearly recognizable. Add minimal clean editorial framing with a thin border and small headline text.",
  },
  {
    id: "pixel-art",
    label: "16-Bit Pixel Art",
    accent: "#22d3ee",
    bgTop: "#090d16",
    bgBottom: "#162033",
    prompt:
      "Restyle the uploaded real study/stream frame into tasteful 16-bit indie-game pixel art with crisp lighting and cozy late-night desk colors. Keep the person's real face, glasses, headphones, and laptop recognizable. Minimal clean card frame, no cluttered neon slop.",
  },
  {
    id: "watercolor",
    label: "Minimal Watercolor & Ink",
    accent: "#38bdf8",
    bgTop: "#111827",
    bgBottom: "#1f2937",
    prompt:
      "Restyle the uploaded real study/stream frame into a minimal architectural watercolor and fine ink sketch on matte textured paper. Keep the person's likeness and glasses recognizable. Add subtle calm margins and clean editorial typography.",
  },
  {
    id: "pop-art",
    label: "American Pop Art Halftone",
    accent: "#f43f5e",
    bgTop: "#18181b",
    bgBottom: "#27272a",
    prompt:
      "Restyle the uploaded real study/stream frame into clean modern American pop art with subtle halftone shading, crisp black ink outlines, and restrained primary accent colors. Keep the person recognizable. Minimal framed poster look, not overly loud.",
  },
  {
    id: "risograph",
    label: "Retro Risograph Print",
    accent: "#10b981",
    bgTop: "#0c1512",
    bgBottom: "#172621",
    prompt:
      "Restyle the uploaded real study/stream frame into a 2-color retro risograph zine print (deep charcoal + teal/emerald + subtle warm grain). Keep the person's likeness recognizable. Clean minimal border framing with quiet editorial layout.",
  },
  {
    id: "anime-dusk",
    label: "Lofi Anime Dusk",
    accent: "#a78bfa",
    bgTop: "#121024",
    bgBottom: "#231e3d",
    prompt:
      "Restyle the uploaded real study/stream frame into a serene, cinematic lofi anime study illustration with soft dusk lamp light and muted lavender-blue shadows. Keep the person's glasses, hair, headphones, and setup recognizable. Clean minimal framing.",
  },
  {
    id: "blueprint",
    label: "Engineering Blueprint Sketch",
    accent: "#60a5fa",
    bgTop: "#0a192f",
    bgBottom: "#112240",
    prompt:
      "Restyle the uploaded real study/stream frame into a refined technical engineering blueprint illustration with delicate white/cyan linework over deep drafting navy. Keep the person recognizable with clean geometric corner ticks and minimal text framing.",
  },
  {
    id: "retro-zine",
    label: "Editorial Collage Zine",
    accent: "#eab308",
    bgTop: "#141414",
    bgBottom: "#222222",
    prompt:
      "Restyle the uploaded real study/stream frame into a minimal monochrome editorial zine poster with warm paper grain, clean matte tape framing, and one restrained mustard-yellow accent bar. Keep the person clearly recognizable.",
  },
];

export const MUSIC_MOODS = [
  { id: "calm-lofi", label: "Calm Lo-Fi Drift", tempo: "slow", chordHz: [220, 261.63, 329.63, 392] },
  { id: "warm-ambient", label: "Warm Study Ambient", tempo: "gentle", chordHz: [196, 246.94, 293.66, 369.99] },
  { id: "focus-rise", label: "Inspirational Focus Rise", tempo: "steady", chordHz: [261.63, 329.63, 392, 493.88] },
];

/**
 * Daily IST schedule slots (randomized ±5–20 min jitter at runtime).
 * LinkedIn stays strictly professional (job-safe).
 * X / Reddit / Bluesky allow casual Gen-Z / internet builder slang.
 */
export const DAILY_SLOTS = [
  { id: "morning-x", timeIST: "08:30", platforms: ["x"], kind: "morning", tone: "casual_genz" },
  { id: "morning-bsky", timeIST: "08:45", platforms: ["bluesky"], kind: "morning", tone: "casual_genz" },
  { id: "morning-reddit", timeIST: "09:00", platforms: ["reddit"], kind: "morning", tone: "casual_genz" },
  { id: "morning-substack", timeIST: "09:15", platforms: ["substack"], kind: "morning", tone: "chill_reflection" },
  { id: "morning-linkedin", timeIST: "10:30", platforms: ["linkedin"], kind: "morning", tone: "professional" },
  { id: "midday-x", timeIST: "12:30", platforms: ["x"], kind: "midday_goal", tone: "casual_genz" },
  { id: "afternoon-x", timeIST: "16:00", platforms: ["x"], kind: "afternoon", tone: "casual_genz" },
  { id: "afternoon-bsky", timeIST: "16:15", platforms: ["bluesky"], kind: "afternoon", tone: "casual_genz" },
  { id: "afternoon-reddit", timeIST: "16:30", platforms: ["reddit"], kind: "afternoon", tone: "casual_genz" },
  { id: "checkin-alert", timeIST: "18:00", platforms: [], kind: "checkin_push", tone: "prompt" },
  { id: "evening-recap-substack", timeIST: "19:45", platforms: ["substack"], kind: "recap_media", tone: "chill_reflection" },
  { id: "evening-recap-x", timeIST: "20:00", platforms: ["x"], kind: "recap_media", tone: "casual_genz" },
  { id: "evening-recap-linkedin", timeIST: "20:15", platforms: ["linkedin"], kind: "recap_media", tone: "professional" },
  { id: "evening-shorts", timeIST: "20:20", platforms: ["youtube_shorts"], kind: "shorts_reel", tone: "casual_genz" },
  { id: "evening-recap-bsky", timeIST: "20:30", platforms: ["bluesky"], kind: "recap_media", tone: "casual_genz" },
  { id: "night-reddit", timeIST: "22:45", platforms: ["reddit"], kind: "night_recap", tone: "casual_genz" },
  { id: "night-x", timeIST: "23:00", platforms: ["x"], kind: "night", tone: "casual_genz" },
  { id: "night-substack", timeIST: "23:10", platforms: ["substack"], kind: "night", tone: "chill_reflection" },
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

export function getISTNow() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(ist.getUTCDate()).padStart(2, "0");
  const hh = ist.getUTCHours();
  const min = ist.getUTCMinutes();
  const dayOfYear = Math.floor(
    (Date.UTC(yyyy, ist.getUTCMonth(), ist.getUTCDate()) - Date.UTC(yyyy, 0, 0)) / 86400000
  );
  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    timeMinutes: hh * 60 + min,
    hhmm: `${String(hh).padStart(2, "0")}:${String(min).padStart(2, "0")}`,
    weekday: ist.getUTCDay(), // 0 = Sun
    dayOfYear,
    iso: new Date().toISOString(),
  };
}

export function getStyleForDay(dayOfYear) {
  return ART_STYLES[Math.abs(dayOfYear) % ART_STYLES.length];
}

export function getMusicForDay(dayOfYear) {
  return MUSIC_MOODS[Math.abs(dayOfYear) % MUSIC_MOODS.length];
}
