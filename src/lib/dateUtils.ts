/**
 * Timezone-safe date utility functions for local-first tracking.
 * Avoids UTC shifting bugs caused by `.toISOString()`.
 */

export function formatDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0); // midday avoids DST boundaries
}

export function getTodayDateString(): string {
  return formatDateKey(new Date());
}

export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const d = parseDateKey(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return formatDateKey(d);
}

export function getDaysDiff(fromStr: string, toStr: string): number {
  const from = parseDateKey(fromStr);
  const to = parseDateKey(toStr);
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatNiceDate(dateStr: string): string {
  try {
    const d = parseDateKey(dateStr);
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
  } catch {
    return dateStr;
  }
}

export function getDayOfWeekName(dateStr: string): string {
  try {
    const d = parseDateKey(dateStr);
    return d.toLocaleDateString("en-US", { weekday: "long" });
  } catch {
    return "";
  }
}

/**
 * Returns current date, hour, minute, and formatted time string in IST (Asia/Kolkata).
 * Guarantees consistent scheduling regardless of server hosting region (UTC/US/EU).
 */
export function getISTNow(d: Date = new Date()): {
  dateStr: string;
  hour: number;
  minute: number;
  timeStr: string;
} {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const parts = formatter.formatToParts(d);
  const m: Record<string, string> = {};
  for (const p of parts) {
    m[p.type] = p.value;
  }
  const dateStr = `${m.year}-${m.month}-${m.day}`;
  const rawHour = parseInt(m.hour || "0", 10);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = parseInt(m.minute || "0", 10);
  const timeStr = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")} IST`;

  return { dateStr, hour, minute, timeStr };
}
