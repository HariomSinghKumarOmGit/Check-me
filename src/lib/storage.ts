import { StudyState, DailyTrackingRecord, CustomMilestoneItem } from "@/types/tracker";
import { getMLDayForDate, getRustDayForDate } from "@/data/syllabus";
import { createDefaultAlarmPreferences, mergeAlarmPreferences } from "./alarmDefaults";
import {
  formatDateKey,
  parseDateKey,
  getTodayDateString,
  addDaysToDateStr,
  getDaysDiff,
  formatNiceDate
} from "./dateUtils";

export {
  formatDateKey,
  parseDateKey,
  getTodayDateString,
  addDaysToDateStr,
  getDaysDiff,
  formatNiceDate
};

export const LOCAL_STORAGE_KEY = "check_me_study_data_doc_v1";

export function createDefaultRecord(date: string, startDateStr: string = "2026-11-16"): DailyTrackingRecord {
  // Phase 1 (15-Day NumPy + Pandas + Matplotlib + Seaborn) starts on 2026-12-27 (after Dec 26 final exam)
  // Day 16-33 continues the extended AAML Machine Learning syllabus
  let mlDayNum = 1;
  let rustDayNum = 2;
  try {
    mlDayNum = getMLDayForDate(date);
    rustDayNum = getRustDayForDate(date);
  } catch {
    mlDayNum = 1;
    rustDayNum = 1;
  }

  // Prepopulate specific tasks for official Lab Practicals (2nd Shift: 1:30 PM - 4:30 PM)
  const defaultMilestones: CustomMilestoneItem[] = [];
  if (date === "2026-11-26") {
    defaultMilestones.push({
      id: "lab-task-2026-11-26",
      title: "🔬 ES 251: CM Lab Practical (2nd Shift: 1:30 PM – 4:30 PM)",
      subtitle: "Dr. Jaya Bhadauria • Numerical Algorithms, Simpson's 1/3 & Viva Prep",
      completed: false
    });
  } else if (date === "2026-11-30") {
    defaultMilestones.push({
      id: "lab-task-2026-11-30",
      title: "🔬 CIC 255: DS Lab Practical (2nd Shift: 1:30 PM – 4:30 PM)",
      subtitle: "Ms. Gunjan Sethi • Linked Lists, BST, Infix-Postfix & Viva Prep",
      completed: false
    });
  } else if (date === "2026-12-02") {
    defaultMilestones.push({
      id: "lab-task-2026-12-02",
      title: "🔬 CIC 257: OOPS Lab Practical (2nd Shift: 1:30 PM – 4:30 PM)",
      subtitle: "Ms. Pooja Dahiya • C++ Operator Overloading, Virtual Functions & Viva Prep",
      completed: false
    });
  } else if (date === "2026-12-04") {
    defaultMilestones.push({
      id: "lab-task-2026-12-04",
      title: "🔬 ECC 253: DLCD Lab Practical (2nd Shift: 1:30 PM – 4:30 PM)",
      subtitle: "Dr. Purnima Bhardwaj • IC 7476/7408 Pinouts, Adders/Counters & Viva Prep",
      completed: false
    });
  }

  return {
    date,
    mlCompleted: false,
    mlDayNumber: mlDayNum,
    rustCompleted: false,
    rustDayNumber: rustDayNum,
    syllabusNotes: "",
    firstHalfLog: "",
    sittingMinutes: 0,
    sittingNotes: "",
    secondHalfLog: "",
    sleepStartTime: undefined,
    sleepEndTime: undefined,
    sleepDurationMinutes: undefined,
    halfTime: undefined,
    firstHalfNotified: false,
    secondHalfNotified: false,
    collegeMinutes: 0,
    collegeCompleted: false,
    collegeSkipped: false,
    gymCompleted: false,
    waterBottles: 0,
    dismissedExamReminder: false,
    wakeRemindersSent: [],
    mandatoryRemindersSent: [],
    alarmsTriggeredToday: [],
    workCheckins: {},
    customMilestones: defaultMilestones,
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
      examReminderTitle: "Today's Exam: CM (Computational Methods)",
      startDate: "2026-11-16",
      incomeGoal: "₹2L",
      syncPasscode: "TRACKER-2026",
      customTimers: [],
      scheduledPriorities: [],
      alarmPreferences: createDefaultAlarmPreferences(),
      weights: {
        ml: 30,
        rust: 10,
        sitting: 40,
        college: 10,
        gym: 6,
        water: 4,
        syllabus: 40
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
        ...(parsed.settings || {}),
        alarmPreferences: mergeAlarmPreferences(parsed.settings?.alarmPreferences)
      },
      dailyRecords: {
        ...(parsed.dailyRecords || {})
      },
      pushSubscriptions: parsed.pushSubscriptions || [],
      activeSleep: parsed.activeSleep || null,
      ...(parsed.automation ? { automation: parsed.automation } : {})
    };

    const today = getTodayDateString();
    if (!merged.dailyRecords[today]) {
      merged.dailyRecords[today] = createDefaultRecord(today);
    }

    // Harmonize syllabusNotes <-> firstHalfLog, sittingNotes <-> secondHalfLog, and post-Dec 26 ML timeline
    Object.keys(merged.dailyRecords).forEach((dKey) => {
      const rec = merged.dailyRecords[dKey];
      if (rec) {
        if (!rec.firstHalfLog && rec.syllabusNotes) rec.firstHalfLog = rec.syllabusNotes;
        if (!rec.syllabusNotes && rec.firstHalfLog) rec.syllabusNotes = rec.firstHalfLog;
        if (!rec.secondHalfLog && rec.sittingNotes) rec.secondHalfLog = rec.sittingNotes;
        if (!rec.sittingNotes && rec.secondHalfLog) rec.sittingNotes = rec.secondHalfLog;
        if (!rec.mlCompleted) {
          rec.mlDayNumber = getMLDayForDate(dKey);
        }
        if (!rec.rustCompleted) {
          rec.rustDayNumber = getRustDayForDate(dKey);
        }
      }
    });

    // Ensure dismissal status is strictly honored across page reloads
    if (localStorage.getItem(`check_me_dismissed_reminder_${today}`) === "true") {
      merged.dailyRecords[today].dismissedExamReminder = true;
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
    // Sync fast date-based dismissal keys
    if (state.dailyRecords) {
      Object.keys(state.dailyRecords).forEach((dateKey) => {
        if (state.dailyRecords[dateKey]?.dismissedExamReminder) {
          localStorage.setItem(`check_me_dismissed_reminder_${dateKey}`, "true");
        } else {
          localStorage.removeItem(`check_me_dismissed_reminder_${dateKey}`);
        }
      });
    }
  } catch (err) {
    console.error("Failed to save state to localStorage:", err);
  }
}

import { getApiUrl } from "./apiBase";
import {
  isSupabaseConfigured,
  saveStateToSupabase,
  fetchStateFromSupabase
} from "./supabaseClient";
import { Capacitor } from "@capacitor/core";

export async function syncStateToBackend(
  state: StudyState,
  passcode: string,
  keepalive = false
): Promise<{ success: boolean; updatedAt?: string; error?: string }> {
  try {
    // In native app mode with Supabase configured, sync directly to Supabase
    if (
      typeof window !== "undefined" &&
      Capacitor.isNativePlatform() &&
      isSupabaseConfigured()
    ) {
      const ok = await saveStateToSupabase(
        state,
        passcode || state.settings.syncPasscode
      );
      if (ok) {
        return { success: true, updatedAt: new Date().toISOString() };
      }
      return { success: false, error: "Supabase sync failed" };
    }

    const res = await fetch(getApiUrl("/api/sync"), {
      method: "POST",
      keepalive,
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
    if (
      typeof window !== "undefined" &&
      Capacitor.isNativePlatform() &&
      isSupabaseConfigured()
    ) {
      const doc = await fetchStateFromSupabase();
      if (doc) {
        return { success: true, state: doc.state, updatedAt: doc.updatedAt };
      }
      return { success: false, error: "No state in Supabase yet" };
    }

    const res = await fetch(getApiUrl("/api/sync"), {
      cache: "no-store",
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
