import { AlarmSlotId, DailyTrackingRecord } from "@/types/tracker";

/**
 * Sleep Schedule & Day Halves calculation utilities.
 * Handles sleep tracking, wake-up calculation, dividing the day into halves,
 * and determining reminder target times.
 */

export interface DayHalvesCalculation {
  bedtimeStr: string;         // e.g. "11:30 PM"
  wakeTimeStr: string;        // e.g. "07:30 AM"
  nextBedtimeStr: string;     // e.g. "11:30 PM"
  sleepDurationMinutes: number; // e.g. 480 (8 hours)
  sleepDurationFormatted: string; // e.g. "8h 00m"
  awakeDurationMinutes: number; // e.g. 960 (16 hours)
  awakeDurationFormatted: string; // e.g. "16h 00m"
  halfAwakeMinutes: number;   // e.g. 480 (8 hours)
  halfTimeStr: string;        // e.g. "03:30 PM"
  halfTimeIso: string;        // ISO string for scheduled alarm/notification
  firstHalfWindow: string;    // e.g. "7:30 AM – 3:30 PM"
  secondHalfWindow: string;   // e.g. "3:30 PM – 11:30 PM"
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
      timeZone: "Asia/Kolkata",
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

function makeISTDate(dateStr: string, hour: number, minute: number): Date {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${dateStr}T${hh}:${mm}:00+05:30`);
}

/**
 * Parse an ISO string or time string into a valid Date on dateStr (IST)
 */
export function parseDateTimeOrFallback(
  timeInput: string | undefined,
  dateStr: string,
  defaultHour: number,
  defaultMinute: number
): Date {
  if (!timeInput) {
    return makeISTDate(dateStr, defaultHour, defaultMinute);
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
      return makeISTDate(dateStr, hour, minute);
    }
  }

  return makeISTDate(dateStr, defaultHour, defaultMinute);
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

  let wakeDate: Date;
  if (sleepEndInput) {
    wakeDate = parseDateTimeOrFallback(sleepEndInput, dateStr, 7, 0);
  } else {
    wakeDate = makeISTDate(dateStr, 7, 0);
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
    // Previous night 11:30 PM IST
    bedDate = new Date(makeISTDate(dateStr, 23, 30).getTime() - 24 * 60 * 60 * 1000);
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
    nextBedtimeStr: nextBedtimeFormatted,
    sleepDurationMinutes,
    sleepDurationFormatted: formatDurationHM(sleepDurationMinutes),
    awakeDurationMinutes,
    awakeDurationFormatted: formatDurationHM(awakeDurationMinutes),
    halfAwakeMinutes,
    halfTimeStr: halfTimeFormatted,
    halfTimeIso: halfTimeDate.toISOString(),
    firstHalfWindow: `${wakeTimeFormatted} – ${halfTimeFormatted}`,
    secondHalfWindow: `${halfTimeFormatted} – ${nextBedtimeFormatted}`,
    isPastHalfTime,
    isPastBedtime,
    progressPercentage
  };
}

export interface TrackedNightEntry {
  date: string;
  sleepDurationMinutes: number;
  sleepDurationFormatted: string;
  bedtimeStr: string;
  wakeTimeStr: string;
  halfTimeStr: string;
  record: DailyTrackingRecord;
}

/**
 * Returns total count of nights tracked across all daily records.
 */
export function getNightTrackingCount(dailyRecords: Record<string, DailyTrackingRecord> = {}): number {
  return Object.values(dailyRecords).filter(
    (r) => (r.sleepDurationMinutes !== undefined && r.sleepDurationMinutes > 0) || Boolean(r.sleepEndTime)
  ).length;
}

/**
 * Returns a sorted list of all tracked nights (newest date first).
 */
export function getTrackedNightsList(dailyRecords: Record<string, DailyTrackingRecord> = {}): TrackedNightEntry[] {
  const entries: TrackedNightEntry[] = [];

  for (const [date, rec] of Object.entries(dailyRecords)) {
    if ((rec.sleepDurationMinutes !== undefined && rec.sleepDurationMinutes > 0) || rec.sleepEndTime) {
      const calc = calculateDayHalves(rec.sleepStartTime, rec.sleepEndTime, date);
      entries.push({
        date,
        sleepDurationMinutes: rec.sleepDurationMinutes || calc.sleepDurationMinutes,
        sleepDurationFormatted: formatDurationHM(rec.sleepDurationMinutes || calc.sleepDurationMinutes),
        bedtimeStr: calc.bedtimeStr,
        wakeTimeStr: calc.wakeTimeStr,
        halfTimeStr: rec.halfTime || calc.halfTimeStr,
        record: rec
      });
    }
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Cleanly reset and delete sleep tracking data from a record.
 */
export function clearSleepFromRecord(record: DailyTrackingRecord): DailyTrackingRecord {
  return {
    ...record,
    sleepStartTime: undefined,
    sleepEndTime: undefined,
    sleepDurationMinutes: undefined,
    halfTime: undefined,
    firstHalfNotified: undefined,
    secondHalfNotified: undefined,
    wakeRemindersSent: [],
    lastWakeReminderSentAt: undefined,
    wakeRemindersSentCount: 0,
    updatedAt: new Date().toISOString()
  };
}

export interface WakeIntervalInfo {
  hourOffset: number; // 4, 8, 12, 16
  time: Date;
  timeStr: string;
  isPast: boolean;
  isSent: boolean;
}

export interface Wake4HourStatus {
  wakeTime: Date;
  wakeTimeStr: string;
  elapsedHours: number;
  currentMilestoneHour: number; // 0, 4, 8, 12, 16
  nextMilestoneHour: number;    // 4, 8, 12, 16
  nextMilestoneTimeStr: string;
  isDue: boolean;
  milestones: WakeIntervalInfo[];
  sentCount: number;
}

/**
 * Calculates accurate 4-hour intervals following the recorded wake-up time.
 * E.g. Wake at 7:30 AM -> intervals at 11:30 AM (4h), 3:30 PM (8h), 7:30 PM (12h), 11:30 PM (16h).
 */
export function getWake4HourStatus(record: DailyTrackingRecord, now = new Date()): Wake4HourStatus {
  const dateStr = record.date;

  let wakeTime: Date;
  if (record.sleepEndTime) {
    wakeTime = parseDateTimeOrFallback(record.sleepEndTime, dateStr, 7, 0);
  } else {
    wakeTime = makeISTDate(dateStr, 7, 0);
  }

  const elapsedMs = now.getTime() - wakeTime.getTime();
  const elapsedHours = Math.max(0, elapsedMs / (3600 * 1000));

  const sentList = record.wakeRemindersSent || [];

  const hourSteps = [4, 8, 12, 16];
  const milestones: WakeIntervalInfo[] = hourSteps.map((h) => {
    const t = new Date(wakeTime.getTime() + h * 3600 * 1000);
    return {
      hourOffset: h,
      time: t,
      timeStr: formatTimeAMPM(t),
      isPast: now.getTime() >= t.getTime(),
      isSent: sentList.includes(h)
    };
  });

  let currentMilestoneHour = 0;
  for (const h of hourSteps) {
    if (elapsedHours >= h) {
      currentMilestoneHour = h;
    }
  }

  const nextItem = milestones.find((m) => !m.isPast);
  const nextMilestoneHour = nextItem ? nextItem.hourOffset : 16;
  const nextMilestoneTimeStr = nextItem ? nextItem.timeStr : "Tomorrow";

  const isDue = currentMilestoneHour > 0 && !sentList.includes(currentMilestoneHour);

  return {
    wakeTime,
    wakeTimeStr: formatTimeAMPM(wakeTime),
    elapsedHours,
    currentMilestoneHour,
    nextMilestoneHour,
    nextMilestoneTimeStr,
    isDue,
    milestones,
    sentCount: sentList.length
  };
}

export interface DailyAlarmSlot {
  id: AlarmSlotId;
  type: "reset" | "checkin";
  half: 1 | 2;
  label: string;
  shortLabel: string;
  title: string;
  body: string;
  scheduledAt: Date;
  scheduledIso: string;
  scheduledTimeStr: string;
  durationSeconds: number; // 180 for reset, 30 for checkin
  isDue: boolean;
  isPast: boolean;
}

/**
 * Computes the 6 daily alarm slots from the user's sleep/wake halves:
 * - 2 Reset-to-Work 3-minute continuous alarms (1st half start, 2nd half start)
 * - 4 Working-or-Not 30-second check-in alarms (2 in 1st half, 2 in 2nd half)
 */
export function calculateSixDailyAlarms(
  sleepStartInput?: string,
  sleepEndInput?: string,
  targetDateStr?: string,
  now: Date = new Date()
): DailyAlarmSlot[] {
  const halves = calculateDayHalves(sleepStartInput, sleepEndInput, targetDateStr);
  const halfTimeDate = new Date(halves.halfTimeIso);
  const wakeDate = new Date(halfTimeDate.getTime() - halves.halfAwakeMinutes * 60 * 1000);

  const oneThirdMs = Math.round(halves.halfAwakeMinutes / 3) * 60 * 1000;
  const twoThirdsMs = Math.round((2 * halves.halfAwakeMinutes) / 3) * 60 * 1000;
  const nowMs = now.getTime();
  const DUE_WINDOW_MS = 30 * 60 * 1000; // 30-minute window after scheduled time

  const rawSlots: Array<{
    id: AlarmSlotId;
    type: "reset" | "checkin";
    half: 1 | 2;
    label: string;
    shortLabel: string;
    title: string;
    body: string;
    scheduledAt: Date;
    durationSeconds: number;
  }> = [
    {
      id: "half1-reset",
      type: "reset",
      half: 1,
      label: "1st Half Reset to Work",
      shortLabel: "H1 Reset",
      title: "⏰ Reset to Work — 1st Half",
      body: "1st half started! Buzzing for 3 min until you dismiss and start working.",
      scheduledAt: wakeDate,
      durationSeconds: 180
    },
    {
      id: "half1-check1",
      type: "checkin",
      half: 1,
      label: "1st Half Check-in #1",
      shortLabel: "H1 #1",
      title: "⚡ Working or Not? (1st Half #1)",
      body: "Quick check-in: Are you working right now? Answer within 30s.",
      scheduledAt: new Date(wakeDate.getTime() + oneThirdMs),
      durationSeconds: 30
    },
    {
      id: "half1-check2",
      type: "checkin",
      half: 1,
      label: "1st Half Check-in #2",
      shortLabel: "H1 #2",
      title: "⚡ Working or Not? (1st Half #2)",
      body: "Quick check-in: Are you still working? Answer within 30s.",
      scheduledAt: new Date(wakeDate.getTime() + twoThirdsMs),
      durationSeconds: 30
    },
    {
      id: "half2-reset",
      type: "reset",
      half: 2,
      label: "2nd Half Reset to Work",
      shortLabel: "H2 Reset",
      title: "⏰ Reset to Work — 2nd Half",
      body: "2nd half started! Buzzing for 3 min until you dismiss and reset to work.",
      scheduledAt: halfTimeDate,
      durationSeconds: 180
    },
    {
      id: "half2-check1",
      type: "checkin",
      half: 2,
      label: "2nd Half Check-in #1",
      shortLabel: "H2 #1",
      title: "⚡ Working or Not? (2nd Half #1)",
      body: "Quick check-in: Are you working right now? Answer within 30s.",
      scheduledAt: new Date(halfTimeDate.getTime() + oneThirdMs),
      durationSeconds: 30
    },
    {
      id: "half2-check2",
      type: "checkin",
      half: 2,
      label: "2nd Half Check-in #2",
      shortLabel: "H2 #2",
      title: "⚡ Working or Not? (2nd Half #2)",
      body: "Final check-in: Are you working right now? Answer within 30s.",
      scheduledAt: new Date(halfTimeDate.getTime() + twoThirdsMs),
      durationSeconds: 30
    }
  ];

  return rawSlots.map((slot) => {
    const tMs = slot.scheduledAt.getTime();
    const diff = nowMs - tMs;
    return {
      ...slot,
      scheduledIso: slot.scheduledAt.toISOString(),
      scheduledTimeStr: formatTimeAMPM(slot.scheduledAt),
      isDue: diff >= 0 && diff <= DUE_WINDOW_MS,
      isPast: diff >= 0
    };
  });
}
