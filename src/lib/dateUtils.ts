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
