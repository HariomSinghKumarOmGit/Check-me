import { StudyState, DailyTrackingRecord } from "@/types/tracker";
import { isBeforeDec1 } from "./scoring";

export const LOCAL_STORAGE_KEY = "check_me_study_data_doc_v1";

export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createDefaultRecord(date: string, startDateStr: string = "2026-11-16"): DailyTrackingRecord {
  // Calculate relative day number (1 to 20) based on date diff from startDate
  let dayNum = 1;
  try {
    const start = new Date(startDateStr + "T00:00:00").getTime();
    const cur = new Date(date + "T00:00:00").getTime();
    const diffDays = Math.round((cur - start) / (1000 * 60 * 60 * 24));
    dayNum = Math.min(20, Math.max(1, diffDays + 1));
  } catch {
    dayNum = 1;
  }

  return {
    date,
    mlCompleted: false,
    mlDayNumber: dayNum,
    rustCompleted: false,
    rustDayNumber: dayNum,
    syllabusNotes: "",
    sittingMinutes: 0,
    sittingNotes: "",
    collegeMinutes: 0,
    collegeCompleted: false,
    collegeSkipped: isBeforeDec1(date),
    gymCompleted: false,
    waterBottles: 0,
    dismissedExamReminder: false,
    customMilestones: [],
    updatedAt: new Date().toISOString()
  };
}

export function createInitialState(): StudyState {
  const today = getTodayDateString();
  const initialRec = createDefaultRecord(today);

  return {
    version: 1,
    lastSyncedAt: undefined,
    settings: {
      theme: "light",
      appName: "Daily Pulse",
      userAvatarLetter: "A",
      reminderIntervalHours: 4,
      examDate: "2026-12-16",
      examReminderTitle: "Prepare for DSA midterm",
      startDate: "2026-11-16",
      incomeGoal: "₹2L",
      syncPasscode: "TRACKER-2026",
      weights: {
        sitting: 40,
        syllabus: 40,
        college: 10,
        gym: 10
      },
      integrations: {
        googleCalendar: false,
        googleAuth: false
      }
    },
    dailyRecords: {
      [today]: initialRec
    },
    pushSubscriptions: []
  };
}

export function loadSavedState(): StudyState {
  if (typeof window === "undefined") {
    return createInitialState();
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      saveStateLocally(initial);
      return initial;
    }

    const parsed = JSON.parse(raw);
    const initial = createInitialState();

    const merged: StudyState = {
      version: 1,
      lastSyncedAt: parsed.lastSyncedAt || undefined,
      settings: {
        ...initial.settings,
        ...(parsed.settings || {})
      },
      dailyRecords: {
        ...(parsed.dailyRecords || {})
      },
      pushSubscriptions: parsed.pushSubscriptions || []
    };

    const today = getTodayDateString();
    if (!merged.dailyRecords[today]) {
      merged.dailyRecords[today] = createDefaultRecord(today);
    }

    return merged;
  } catch (err) {
    console.error("Error reading localStorage:", err);
    return createInitialState();
  }
}

export function saveStateLocally(state: StudyState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error("Failed to save state to localStorage:", err);
  }
}

export async function syncStateToBackend(
  state: StudyState,
  passcode: string
): Promise<{ success: boolean; updatedAt?: string; error?: string }> {
  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sync-passcode": passcode || state.settings.syncPasscode
      },
      body: JSON.stringify({ state })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      return { success: true, updatedAt: data.updatedAt };
    }
    return { success: false, error: data.error || "Sync failed" };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

export async function fetchStateFromBackend(
  passcode: string
): Promise<{ success: boolean; state?: StudyState; updatedAt?: string; error?: string }> {
  try {
    const res = await fetch("/api/sync", {
      headers: {
        "x-sync-passcode": passcode
      }
    });

    const data = await res.json();
    if (res.ok && data.success) {
      return { success: true, state: data.data, updatedAt: data.updatedAt };
    }
    return { success: false, error: data.error || "Fetch failed" };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}
