/**
 * Isolated runtime config & time helpers for the Check me Cloud Notifier.
 * Zero external dependencies — Node.js built-ins only.
 */

export const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function getNotifierEnv() {
  return {
    supabaseUrl: (process.env.SUPABASE_URL || "").replace(/\/+$/, ""),
    supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    firebaseServiceAccountRaw: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "",
    slot: (process.env.SLOT || "auto").toLowerCase(),
    force: String(process.env.FORCE || "false").toLowerCase() === "true",
    dryRun: String(process.env.DRY_RUN || "false").toLowerCase() === "true",
  };
}

export function getISTNow(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(d);
  const m = {};
  for (const p of parts) m[p.type] = p.value;
  const rawHour = Number(m.hour || "0");
  return {
    dateStr: `${m.year}-${m.month}-${m.day}`,
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(m.minute || "0"),
    dayOfWeek: WEEKDAY_INDEX[m.weekday] ?? 0,
    iso: d.toISOString(),
  };
}

export function parseHHMM(hhmm) {
  if (typeof hhmm !== "string" || !hhmm.includes(":")) return null;
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10));
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Checks whether current IST time (totalMins) falls inside a quiet window
 * (supports overnight windows like 23:00 -> 07:00).
 */
export function isInQuietHours(totalMins, startHHMM, endHHMM) {
  const start = parseHHMM(startHHMM);
  const end = parseHHMM(endHHMM);
  if (start === null || end === null || start === end) return false;
  if (start < end) {
    return totalMins >= start && totalMins < end;
  }
  return totalMins >= start || totalMins < end;
}

export function getPhonePushConfig(state) {
  const alarmPrefs = state?.settings?.alarmPreferences || {};
  const pp = alarmPrefs.phonePush || {};
  return {
    enabled: pp.enabled !== false,
    pushOnlyMode: pp.pushOnlyMode !== false,
    workCheckinEnabled: pp.workCheckinEnabled !== false,
    workCheckinIntervalMinutes: Number(pp.workCheckinIntervalMinutes) || 5,
    workCheckinStartHHMM: pp.workCheckinStartHHMM || "08:00",
    workCheckinEndHHMM: pp.workCheckinEndHHMM || "23:00",
    quietHoursEnabled: Boolean(pp.quietHoursEnabled),
    quietHoursStartHHMM: pp.quietHoursStartHHMM || "23:30",
    quietHoursEndHHMM: pp.quietHoursEndHHMM || "06:30",
    cooldownMinutes: Number(pp.cooldownMinutes) || 0,
    quickActionsEnabled: pp.quickActionsEnabled !== false,
    snoozeMinutes: Number(pp.snoozeMinutes) || Number(alarmPrefs.snoozeMinutes) || 15,
    lastSentAt: pp.lastSentAt || "",
    lastWorkCheckinSentAt: pp.lastWorkCheckinSentAt || "",
    lastStatusMessage: pp.lastStatusMessage || "",
  };
}
