import {
  AutomationConfig,
  AutomationPost,
  BrandVoicePreset,
  DailyScoreResult,
  DailyTrackingRecord,
  SocialPlatform,
} from "@/types/tracker";

export interface BrandPresetMeta {
  id: BrandVoicePreset;
  label: string;
  tagline: string;
  badge: string;
  sampleTone: string;
}

export const BRAND_VOICE_PRESETS: BrandPresetMeta[] = [
  {
    id: "builder_log",
    label: "Builder Log",
    tagline: "Crisp daily build-in-public changelog from your 1st & 2nd half logs.",
    badge: "Default",
    sampleTone: "Shipped, measured, moving forward.",
  },
  {
    id: "study_streak",
    label: "Study Streak",
    tagline: "Highlights consistency score, deep-sitting hours, and streak count.",
    badge: "Discipline",
    sampleTone: "Day X locked in. Score, focus, repeat.",
  },
  {
    id: "dev_meme",
    label: "Dev Meme",
    tagline: "Short, punchy, relatable coder + late-night streamer humor.",
    badge: "Viral",
    sampleTone: "Me: 'Just one quick fix.' Clock: 3:00 AM.",
  },
  {
    id: "thread_mode",
    label: "Thread Mode",
    tagline: "Structured multi-beat breakdown for X threads & LinkedIn long-form.",
    badge: "Reach",
    sampleTone: "1/ First half · 2/ Second half · 3/ Tomorrow.",
  },
];

const EVERGREEN_POSTS: Record<BrandVoicePreset, string[]> = {
  builder_log: [
    "Quiet day on the log, loud on execution. Staying locked into the system—deep work, ML, Rust, and showing up live.\n\nConsistency beats intensity every single week.",
    "Building in public means posting the blueprint even on reset days.\n\nCurrent stack: daily two-half tracking + live coding streams + automated recap cards.\n\nBack on the grid tomorrow.",
    "Systems > mood. Tracking 1st half output, 2nd half focus, and live stream hours automatically keeps me honest.",
  ],
  study_streak: [
    "No zero days. Even when the schedule gets messy, the streak rule is simple: show up, move one needle, log it.",
    "Reminder: deep sitting hours compound faster than motivation ever will. Back to the desk.",
    "Daily scorecard check-in: staying committed to the process while the internet sleeps.",
  ],
  dev_meme: [
    "POV: you automated your own accountability so you can't pretend you 'forgot' to post today.",
    "My app tracks my sleep, my study halves, AND snitches to X when I'm building. Zero excuses left.",
    "Shipped a script that posts for me even when I'm buried in Rust compiler errors. Peak productivity or coping? Yes.",
  ],
  thread_mode: [
    "1/ Why I automated my daily public log:\n\n2/ Writing updates manually breaks flow.\n\n3/ Now my tracker pulls 1st half, 2nd half, and YouTube live hours automatically.\n\n4/ If anything fails, my phone pings me inside my To-Do app.",
    "1/ The 2-half system that keeps me consistent:\n\n2/ 1st Half: heavy learning & shipping.\n\n3/ 2nd Half: deep sitting & live streams.\n\n4/ Cloud cron handles the recap while I rest.",
  ],
};

export function createDefaultAutomationConfig(): AutomationConfig {
  return {
    enabled: true,
    alwaysOnFallback: true,
    hybridGeminiCaptions: true,
    activePreset: "builder_log",
    postingTimeIST: "21:30",
    youtubeChannelHandle: "@Daiylogs",
    youtubeChannelId: "UCHdJYclIMwOqThhvJrwD7FQ",
    xHandle: "",
    linkedinHandle: "",
    redditHandle: "",
    substackHandle: "",
    platforms: {
      x: false,
      linkedin: true,
      youtube: true,
      reddit: true,
      substack: true,
    },
    defaultClipSpeed: 12,
    defaultClipDurationSec: 45,
    posts: [],
    alerts: [],
    streams: [],
  };
}

export function formatMinutesToHM(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getCleanLine(text?: string): string {
  return (text || "").trim().replace(/\s+/g, " ");
}

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function buildDailySocialPost(params: {
  record: DailyTrackingRecord;
  score: DailyScoreResult;
  streak: number;
  config: AutomationConfig;
  platform: SocialPlatform;
  presetOverride?: BrandVoicePreset;
}): { content: string; isEvergreen: boolean; cardTitle: string } {
  const { record, score, streak, config, platform, presetOverride } = params;
  const preset = presetOverride || config.activePreset;

  const firstHalf =
    getCleanLine(record.firstHalfLog) || getCleanLine(record.syllabusNotes);
  const secondHalf =
    getCleanLine(record.secondHalfLog) || getCleanLine(record.sittingNotes);
  const whatsInMind = getCleanLine(record.whatsInMind);
  const streamMins = record.streamMinutes || 0;
  const streamSummary = getCleanLine(record.streamSummary);
  const sittingHM = formatMinutesToHM(record.sittingMinutes || 0);
  const streamHM = formatMinutesToHM(streamMins);

  const hasUserLog = Boolean(
    firstHalf ||
      secondHalf ||
      whatsInMind ||
      streamMins > 0 ||
      record.mlCompleted ||
      record.rustCompleted ||
      record.sittingMinutes > 0
  );

  if (!hasUserLog && config.alwaysOnFallback) {
    const pool = EVERGREEN_POSTS[preset];
    const picked = pool[hashSeed(record.date + preset) % pool.length];
    return {
      content: picked,
      isEvergreen: true,
      cardTitle: "ALWAYS-ON CHECK-IN",
    };
  }

  const wins: string[] = [];
  if (record.mlCompleted) wins.push(`ML Day ${record.mlDayNumber}`);
  if (record.rustCompleted) wins.push(`Rust Day ${record.rustDayNumber}`);
  if (record.collegeCompleted) wins.push("College");
  if (record.gymCompleted) wins.push("Gym");
  const winsLine = wins.length > 0 ? wins.join(" · ") : "Deep focus & tracking";

  const streamBlock =
    streamMins > 0
      ? `Live stream: ${streamHM}${streamSummary ? ` — ${streamSummary}` : ""}`
      : "";

  const isLinkedIn = platform === "linkedin";
  const isReddit = platform === "reddit";
  const isSubstack = platform === "substack";

  if (isReddit) {
    const redditLines = [
      `[Day ${Math.max(1, streak)} Build Log] ${record.date} — ${score.totalScore}% (${score.label})`,
      "",
      `**1st half:** ${firstHalf || winsLine}`,
      `**2nd half:** ${secondHalf || `${sittingHM} deep focus session`}`,
      whatsInMind ? `**On my mind:** ${whatsInMind}` : "",
      streamBlock ? `**Stream:** ${streamBlock}` : "",
      "",
      "Posting daily logs + live streams automatically to keep myself accountable. Happy to share the setup or swap notes.",
    ].filter(Boolean);
    return {
      content: redditLines.join("\n"),
      isEvergreen: false,
      cardTitle: `REDDIT LOG · ${record.date}`,
    };
  }

  if (isSubstack) {
    const subLines = [
      `Dailylogs Note — ${record.date}`,
      "",
      `First half: ${firstHalf || winsLine}`,
      `Second half: ${secondHalf || `${sittingHM} deep sitting`}`,
      whatsInMind ? `On my mind: ${whatsInMind}` : "",
      streamBlock,
      "",
      `Scorecard: ${score.totalScore}% (${score.label}) · ${streak}-day streak · ${sittingHM} deep focus.`,
      "",
      "Tomorrow's focus: finish what stayed open and show up live again.",
    ].filter(Boolean);
    return {
      content: subLines.join("\n"),
      isEvergreen: false,
      cardTitle: `SUBSTACK NOTE · ${record.date}`,
    };
  }

  if (preset === "dev_meme") {
    const lines = [
      `Daily patch notes (${record.date}):`,
      `• 1st half: ${firstHalf || "survived the syntax"}`,
      `• 2nd half: ${secondHalf || `${sittingHM} of staring at code until it obeyed`}`,
      whatsInMind ? `• Brain tab open: ${whatsInMind}` : "",
      streamMins > 0 ? `• Streamed for ${streamHM} so there are witnesses.` : "",
      `• Score: ${score.totalScore}% | Streak: ${streak}d`,
      "",
      isLinkedIn ? "#buildinpublic #softwareengineering #coding" : "#buildinpublic #dev",
    ].filter(Boolean);
    return {
      content: lines.join("\n"),
      isEvergreen: false,
      cardTitle: `PATCH NOTES · ${score.totalScore}%`,
    };
  }

  if (preset === "study_streak") {
    const lines = [
      `Day ${Math.max(1, streak)} — ${score.totalScore}% (${score.label})`,
      "",
      `Completed: ${winsLine}`,
      `Deep sitting: ${sittingHM}`,
      streamBlock,
      firstHalf ? `1st half: ${firstHalf}` : "",
      secondHalf ? `2nd half: ${secondHalf}` : "",
      whatsInMind ? `Note: ${whatsInMind}` : "",
      "",
      isLinkedIn
        ? "Showing up daily compounds faster than cramming. On to the next block.\n\n#consistency #machinelearning #rustlang #buildinpublic"
        : "#buildinpublic #100DaysOfCode",
    ].filter(Boolean);
    return {
      content: lines.join("\n"),
      isEvergreen: false,
      cardTitle: `STREAK DAY ${Math.max(1, streak)}`,
    };
  }

  if (preset === "thread_mode") {
    const lines = [
      `1/ Daily Log — ${record.date} (${score.totalScore}% | ${streak}d streak)`,
      "",
      `2/ 1st Half: ${firstHalf || winsLine}`,
      "",
      `3/ 2nd Half: ${secondHalf || `${sittingHM} deep sitting logged.`}`,
      whatsInMind ? `\nOn my mind: ${whatsInMind}` : "",
      streamBlock ? `\n4/ ${streamBlock}` : "",
      `\n${streamBlock ? "5/" : "4/"} Moving forward: double down on the unfinished edge tomorrow.`,
      isLinkedIn ? "\n#buildinpublic #dailylog #learninginpublic" : "\n#buildinpublic",
    ].filter(Boolean);
    return {
      content: lines.join("\n"),
      isEvergreen: false,
      cardTitle: `DAILY THREAD · ${record.date}`,
    };
  }

  // Default: builder_log
  const lines = [
    `Daily Build Log — ${record.date}`,
    "",
    `1st half: ${firstHalf || winsLine}`,
    `2nd half: ${secondHalf || `${sittingHM} deep focus session`}`,
    whatsInMind ? `Note: ${whatsInMind}` : "",
    streamBlock,
    "",
    `Score: ${score.totalScore}% · Streak: ${streak}d · Focus: ${sittingHM}`,
    isLinkedIn
      ? "\nTracking every half automatically so I can stay heads-down and still build in public.\n\n#buildinpublic #engineering #ml #rust"
      : "#buildinpublic",
  ].filter(Boolean);

  return {
    content: lines.join("\n"),
    isEvergreen: false,
    cardTitle: `BUILD LOG · ${score.totalScore}%`,
  };
}

function escapeXml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncate(raw: string, maxLen: number): string {
  const s = (raw || "").trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1).trim()}…`;
}

/**
 * Generates a crisp 1200x630 Apple-inspired monochrome branded summary card (SVG).
 * Zero AI cost — works identically in browser preview and GitHub Actions cloud worker.
 */
export function buildBrandedCardSvg(params: {
  record: DailyTrackingRecord;
  score: DailyScoreResult;
  streak: number;
  cardTitle: string;
  handle?: string;
}): string {
  const { record, score, streak, cardTitle, handle } = params;
  const firstHalf = truncate(
    getCleanLine(record.firstHalfLog) || getCleanLine(record.syllabusNotes) || "ML, Rust & morning execution",
    70
  );
  const secondHalf = truncate(
    getCleanLine(record.secondHalfLog) || getCleanLine(record.sittingNotes) || "Deep sitting & focused shipping",
    70
  );
  const streamHM = formatMinutesToHM(record.streamMinutes || 0);
  const sittingHM = formatMinutesToHM(record.sittingMinutes || 0);
  const pct = Math.max(0, Math.min(100, Math.round(score.totalScore)));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);
  const safeHandle = escapeXml(handle || "MyTraker · Build in Public");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#09090b"/>
      <stop offset="100%" stop-color="#141418"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f4f4f5"/>
      <stop offset="100%" stop-color="#a1a1aa"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="44" y="44" width="1112" height="542" rx="32" fill="#121216" stroke="rgba(255,255,255,0.09)" stroke-width="1.5"/>

  <!-- Top Bar -->
  <text x="92" y="108" fill="#a1a1aa" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="18" font-weight="600" letter-spacing="2.4">${escapeXml(cardTitle)}</text>
  <text x="1108" y="108" text-anchor="end" fill="#71717a" font-family="ui-monospace, SFMono-Regular, monospace" font-size="18">${escapeXml(record.date)}</text>

  <!-- Headline -->
  <text x="92" y="176" fill="#f4f4f5" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="44" font-weight="700" letter-spacing="-1">Daily Execution Snapshot</text>
  <text x="92" y="216" fill="#71717a" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="22">${escapeXml(score.label)} · ${streak} day streak</text>

  <!-- Score Ring -->
  <g transform="translate(1020, 210)">
    <circle cx="0" cy="0" r="${radius}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="12"/>
    <circle cx="0" cy="0" r="${radius}" fill="none" stroke="url(#accent)" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" transform="rotate(-90)"/>
    <text x="0" y="10" text-anchor="middle" fill="#f4f4f5" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="32" font-weight="700">${pct}%</text>
  </g>

  <!-- 1st / 2nd Half Cards -->
  <rect x="92" y="272" width="1016" height="92" rx="18" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.07)"/>
  <text x="122" y="306" fill="#a1a1aa" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="14" font-weight="600" letter-spacing="1.6">FIRST HALF</text>
  <text x="122" y="340" fill="#f4f4f5" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="23" font-weight="500">${escapeXml(firstHalf)}</text>

  <rect x="92" y="382" width="1016" height="92" rx="18" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.07)"/>
  <text x="122" y="416" fill="#a1a1aa" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="14" font-weight="600" letter-spacing="1.6">SECOND HALF</text>
  <text x="122" y="450" fill="#f4f4f5" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="23" font-weight="500">${escapeXml(secondHalf)}</text>

  <!-- Bottom Metrics -->
  <text x="92" y="534" fill="#f4f4f5" font-family="ui-monospace, SFMono-Regular, monospace" font-size="20" font-weight="600">FOCUS ${escapeXml(sittingHM)}</text>
  <text x="310" y="534" fill="#f4f4f5" font-family="ui-monospace, SFMono-Regular, monospace" font-size="20" font-weight="600">STREAM ${escapeXml(streamHM)}</text>
  <text x="540" y="534" fill="#f4f4f5" font-family="ui-monospace, SFMono-Regular, monospace" font-size="20" font-weight="600">STREAK ${streak}D</text>
  <text x="1108" y="534" text-anchor="end" fill="#71717a" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif" font-size="18">${safeHandle}</text>
</svg>`;
}

export async function downloadSvgAsPng(svgString: string, filename: string): Promise<void> {
  if (typeof window === "undefined") return;
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to render SVG card"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, 1200, 630);
    const pngUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function createQueuedPostsForToday(params: {
  record: DailyTrackingRecord;
  score: DailyScoreResult;
  streak: number;
  config: AutomationConfig;
}): AutomationPost[] {
  const { record, score, streak, config } = params;
  const textPlatforms: SocialPlatform[] = ["x", "linkedin", "reddit", "substack"];
  const pickedFromRecord = (record.postOnPlatforms || []).filter((p) =>
    textPlatforms.includes(p)
  );
  const targets: SocialPlatform[] = [];
  if (pickedFromRecord.length > 0) {
    pickedFromRecord.forEach((p) => {
      if (!targets.includes(p)) targets.push(p);
    });
  } else {
    if (config.platforms.x) targets.push("x");
    if (config.platforms.linkedin) targets.push("linkedin");
    if (config.platforms.reddit) targets.push("reddit");
    if (config.platforms.substack) targets.push("substack");
  }

  const nowIso = new Date().toISOString();
  return targets.map((platform) => {
    const built = buildDailySocialPost({
      record,
      score,
      streak,
      config,
      platform,
    });
    return {
      id: `${record.date}-${platform}-${Date.now()}`,
      date: record.date,
      platform,
      preset: config.activePreset,
      content: built.content,
      cardTitle: built.cardTitle,
      isEvergreen: built.isEvergreen,
      status: "scheduled",
      attempts: 0,
      scheduledFor: nowIso,
    };
  });
}
