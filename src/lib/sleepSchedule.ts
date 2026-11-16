/**
 * Sleep Schedule & Day Halves calculation utilities.
 * Handles sleep tracking, wake-up calculation, dividing the day into halves,
 * and determining reminder target times.
 */

export interface DayHalvesCalculation {
  bedtimeStr: string;         // e.g. "11:30 PM"
  wakeTimeStr: string;        // e.g. "07:30 AM"
  sleepDurationMinutes: number; // e.g. 480 (8 hours)
  sleepDurationFormatted: string; // e.g. "8h 00m"
  awakeDurationMinutes: number; // e.g. 960 (16 hours)
  awakeDurationFormatted: string; // e.g. "16h 00m"
  halfAwakeMinutes: number;   // e.g. 480 (8 hours)
  halfTimeStr: string;        // e.g. "03:30 PM"
  halfTimeIso: string;        // ISO string for scheduled alarm/notification
  firstHalfWindow: string;    // e.g. "7:30 AM – 3:30 PM"
  secondHalfWindow: string;   // e.g. "3:30 PM – Bedtime"
  isPastHalfTime: boolean;    // true if current time has passed halfTime
  isPastBedtime: boolean;     // true if current time has passed expected bedtime
  progressPercentage: number; // 0 to 100% of waking day elapsed
}

/**
 * Format a Date to "h:mm A" (e.g. "7:30 AM", "3:45 PM")
 */
export function formatTimeAMPM(date: Date): string {
  try {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
  } catch {
    return "";
  }
}

/**
 * Format minutes into "Xh Ym"
 */
export function formatDurationHM(minutes: number): string {
  const h = Math.floor(Math.max(0, minutes) / 60);
  const m = Math.round(Math.max(0, minutes) % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m < 10 ? `0${m}` : m}m`;
}

/**
 * Parse an ISO string or time string into a valid Date on dateStr
 */
export function parseDateTimeOrFallback(
  timeInput: string | undefined,
  dateStr: string,
  defaultHour: number,
  defaultMinute: number
): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  
  if (!timeInput) {
    return new Date(y, m - 1, d, defaultHour, defaultMinute, 0);
  }

  // If ISO string
  if (timeInput.includes("T")) {
    const parsed = new Date(timeInput);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  // If "HH:mm" 24h format
  if (timeInput.includes(":")) {
    const parts = timeInput.split(":");
    const hour = parseInt(parts[0], 10);
    const minute = parseInt(parts[1], 10);
    if (!isNaN(hour) && !isNaN(minute)) {
      return new Date(y, m - 1, d, hour, minute, 0);
    }
  }

  return new Date(y, m - 1, d, defaultHour, defaultMinute, 0);
}

/**
 * Calculate the exact Day Halves based on recorded Sleep Start (bedtime) and Wake-up time.
 * If user went to sleep at bedtime and woke up at wakeTime:
 * sleepDuration = wakeTime - bedtime
 * wakingHours = 24h - sleepDuration (or expected waking span)
 * halfTime = wakeTime + (wakingHours / 2)
 */
export function calculateDayHalves(
  sleepStartInput?: string,
  sleepEndInput?: string,
  targetDateStr?: string
): DayHalvesCalculation {
  const now = new Date();
  const dateStr = targetDateStr || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  // Default bedtime: 11:30 PM previous night (23:30)
  // Default wake time: 7:00 AM target date (07:00)
  const [y, m, d] = dateStr.split("-").map(Number);
  
  let wakeDate: Date;
  if (sleepEndInput) {
    wakeDate = parseDateTimeOrFallback(sleepEndInput, dateStr, 7, 0);
  } else {
    wakeDate = new Date(y, m - 1, d, 7, 0, 0);
  }

  let bedDate: Date;
  if (sleepStartInput) {
    bedDate = parseDateTimeOrFallback(sleepStartInput, dateStr, 23, 30);
    // If bedDate is chronologically after wakeDate on the same calendar day,
    // bedtime was likely the previous night (e.g. 11:30 PM previous night vs 7:00 AM today)
    if (bedDate.getTime() > wakeDate.getTime()) {
      bedDate = new Date(bedDate.getTime() - 24 * 60 * 60 * 1000);
    }
  } else {
    // Previous night 11:30 PM
    const prevDay = new Date(y, m - 1, d, 23, 30, 0);
    prevDay.setDate(prevDay.getDate() - 1);
    bedDate = prevDay;
  }

  // Calculate sleep duration in minutes
  let diffMs = wakeDate.getTime() - bedDate.getTime();
  if (diffMs <= 0 || diffMs > 16 * 60 * 60 * 1000) {
    // Fallback: 7.5 hours (450 mins)
    diffMs = 7.5 * 60 * 60 * 1000;
  }
  const sleepDurationMinutes = Math.round(diffMs / (60 * 1000));

  // Waking day duration in a 24-hour cycle: 24h - sleep duration
  // E.g., 8h sleep -> 16h awake day
  const totalDayMinutes = 24 * 60; // 1440 mins
  const awakeDurationMinutes = Math.max(12 * 60, Math.min(20 * 60, totalDayMinutes - sleepDurationMinutes));
  const halfAwakeMinutes = Math.round(awakeDurationMinutes / 2);

  // Half time: wakeDate + halfAwakeMinutes
  const halfTimeDate = new Date(wakeDate.getTime() + halfAwakeMinutes * 60 * 1000);
  // Expected next bedtime: wakeDate + awakeDurationMinutes
  const nextBedtimeDate = new Date(wakeDate.getTime() + awakeDurationMinutes * 60 * 1000);

  const isPastHalfTime = now.getTime() >= halfTimeDate.getTime();
  const isPastBedtime = now.getTime() >= nextBedtimeDate.getTime();

  // Waking progress percentage
  const elapsedSinceWake = Math.max(0, now.getTime() - wakeDate.getTime());
  const progressPercentage = Math.min(100, Math.max(0, Math.round((elapsedSinceWake / (awakeDurationMinutes * 60 * 1000)) * 100)));

  const bedtimeFormatted = formatTimeAMPM(bedDate);
  const wakeTimeFormatted = formatTimeAMPM(wakeDate);
  const halfTimeFormatted = formatTimeAMPM(halfTimeDate);
  const nextBedtimeFormatted = formatTimeAMPM(nextBedtimeDate);

  return {
    bedtimeStr: bedtimeFormatted,
    wakeTimeStr: wakeTimeFormatted,
    sleepDurationMinutes,
    sleepDurationFormatted: formatDurationHM(sleepDurationMinutes),
    awakeDurationMinutes,
    awakeDurationFormatted: formatDurationHM(awakeDurationMinutes),
    halfAwakeMinutes,
    halfTimeStr: halfTimeFormatted,
    halfTimeIso: halfTimeDate.toISOString(),
    firstHalfWindow: `${wakeTimeFormatted} – ${halfTimeFormatted}`,
    secondHalfWindow: `${halfTimeFormatted} – Bedtime (${nextBedtimeFormatted})`,
    isPastHalfTime,
    isPastBedtime,
    progressPercentage
  };
}
