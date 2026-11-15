import { StudyState, DailyTrackingRecord } from "@/types/tracker";
import { ML_20_DAY_PLAN } from "@/data/mlPlan";
import { RUST_20_DAY_PLAN, RUST_RAW_LESSONS } from "@/data/rustPlan";
import { isBeforeDec1 } from "./scoring";

export const STORAGE_KEY = "check_me_study_tracker_v2";

export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createInitialState(): StudyState {
  const today = getTodayDateString();
  const defaultCode = "TRACK-" + Math.floor(1000 + Math.random() * 9000);

  const mlDays: StudyState["mlDays"] = {};
  ML_20_DAY_PLAN.forEach(p => {
    mlDays[p.day] = {
      completed: p.day === 1, // Day 1 completed baseline per original syllabus
      completedAt: p.day === 1 ? new Date().toISOString() : undefined,
      notes: ""
    };
  });

  const rustDays: StudyState["rustDays"] = {};
  RUST_20_DAY_PLAN.forEach(p => {
    rustDays[p.day] = {
      completed: false,
      notes: ""
    };
  });

  const rustLessons: StudyState["rustLessons"] = {};
  RUST_RAW_LESSONS.forEach(l => {
    rustLessons[l.id] = { completed: false };
  });

  const initialRecord: DailyTrackingRecord = {
    date: today,
    sittingMinutes: 0,
    sittingNotes: "",
    mlCompleted: true, // initial day 1 baseline
    mlDayNumber: 1,
    rustCompleted: false,
    rustDayNumber: 1,
    collegeStudyMinutes: 0,
    collegeSkipped: isBeforeDec1(today),
    gymCompleted: false,
    waterMl: 0
  };

  return {
    version: 2,
    syncCode: defaultCode,
    currentDayML: 1,
    currentDayRust: 1,
    mlDays,
    rustDays,
    rustLessons,
    dailyRecords: {
      [today]: initialRecord
    },
    reminderEnabled: true,
    reminderIntervalHours: 4,
    soundEnabled: true
  };
}

export function loadSavedState(): StudyState {
  if (typeof window === "undefined") {
    return createInitialState();
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      saveStateLocally(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    const initial = createInitialState();

    // Ensure all days and today record exist
    const merged: StudyState = {
      ...initial,
      ...parsed,
      mlDays: { ...initial.mlDays, ...(parsed.mlDays || {}) },
      rustDays: { ...initial.rustDays, ...(parsed.rustDays || {}) },
      rustLessons: { ...initial.rustLessons, ...(parsed.rustLessons || {}) },
      dailyRecords: { ...initial.dailyRecords, ...(parsed.dailyRecords || {}) }
    };

    const today = getTodayDateString();
    if (!merged.dailyRecords[today]) {
      merged.dailyRecords[today] = {
        date: today,
        sittingMinutes: 0,
        mlCompleted: false,
        mlDayNumber: merged.currentDayML,
        rustCompleted: false,
        rustDayNumber: merged.currentDayRust,
        collegeStudyMinutes: 0,
        collegeSkipped: isBeforeDec1(today),
        gymCompleted: false,
        waterMl: 0
      };
    }

    return merged;
  } catch (err) {
    console.error("Error loading state from localStorage:", err);
    return createInitialState();
  }
}

export function saveStateLocally(state: StudyState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error("Error saving to localStorage:", err);
  }
}

export async function syncStateToCloud(code: string, state: StudyState): Promise<{ success: boolean; updatedAt?: string; error?: string }> {
  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.toUpperCase(), state })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      return { success: true, updatedAt: data.updatedAt };
    }
    return { success: false, error: data.error || "Failed to push to sync cloud" };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

export async function fetchStateFromCloud(code: string): Promise<{ success: boolean; state?: StudyState; updatedAt?: string; notFound?: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/sync?code=${encodeURIComponent(code.toUpperCase())}`);
    const data = await res.json();
    if (res.ok && data.success) {
      return { success: true, state: data.data as StudyState, updatedAt: data.updatedAt };
    }
    if (data.notFound) {
      return { success: false, notFound: true, error: "No cloud backup found for this code yet." };
    }
    return { success: false, error: data.error || "Failed to fetch from cloud" };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

export function exportStateToFile(state: StudyState) {
  const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(state, null, 2))}`;
  const downloadAnchor = document.createElement("a");
  downloadAnchor.setAttribute("href", jsonString);
  downloadAnchor.setAttribute("download", `study-tracker-backup-${getTodayDateString()}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}
