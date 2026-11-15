export interface MLDayPlan {
  day: number;
  startVid: number;
  endVid: number;
  minutes: number;
  topics?: string;
}

export interface RustLesson {
  id: number;
  title: string;
  timeRange: string;
  description: string;
}

export interface RustDayPlan {
  day: number;
  lessons: RustLesson[];
  summary: string;
}

export interface DailyTrackingRecord {
  date: string; // YYYY-MM-DD
  
  // Sitting / Focus Time (40% weight)
  // Target: 4-6h baseline, 6-8h incredible
  sittingMinutes: number; 
  sittingNotes?: string;

  // Main Studies: 2 Parallel 20-Day Plans (40% weight total: 20% ML + 20% Rust)
  mlCompleted: boolean;
  mlDayNumber: number; // which day completed
  mlNotes?: string;

  rustCompleted: boolean;
  rustDayNumber: number; // which day completed
  rustNotes?: string;

  // Gym & College (20% weight total)
  // College studies: 1 hour allotted (skippable/flexible before Dec 1)
  collegeStudyMinutes: number; // target 60 min
  collegeSkipped?: boolean; // if skipped before Dec 1 without penalty
  collegeNotes?: string;

  // Gym Tracker (starts Dec 1) & 2L Water Goal
  gymCompleted: boolean;
  gymWorkoutType?: string; // e.g. "Push", "Pull", "Legs", "Cardio", "Full Body", "Rest"
  gymNotes?: string;
  
  waterMl: number; // target 2000 ml (2L)
}

export interface StudyState {
  version: number;
  lastSyncedAt?: string;
  syncCode?: string;
  
  // Selected active day for the 20-day sprint (1 to 20)
  currentDayML: number;
  currentDayRust: number;

  // Progress tracking per day for ML (Day 1-20)
  mlDays: Record<number, { completed: boolean; completedAt?: string; notes: string }>;

  // Progress tracking per day for Rust (Day 1-20)
  rustDays: Record<number, { completed: boolean; completedAt?: string; notes: string }>;

  // Progress tracking per individual Rust lesson (1-29)
  rustLessons: Record<number, { completed: boolean; completedAt?: string }>;

  // History per date (YYYY-MM-DD)
  dailyRecords: Record<string, DailyTrackingRecord>;

  // Notification settings
  reminderEnabled: boolean;
  reminderIntervalHours: number; // default 4
  lastReminderSent?: string;
  soundEnabled: boolean;
}

export interface DailyScoreBreakdown {
  date: string;
  sittingScore: number;    // out of 40
  sittingHours: number;
  mainStudyScore: number;  // out of 40 (20 ML + 20 Rust)
  mlDone: boolean;
  rustDone: boolean;
  secondaryScore: number;  // out of 20 (College + Gym + Water)
  collegeScore: number;
  gymScore: number;
  waterScore: number;
  totalScore: number;      // out of 100
  tier: "needs-push" | "good" | "fabulous" | "extreme";
  tierLabel: string;
  feedback: string;
}

export interface WeeklyScoreSummary {
  startDate: string;
  endDate: string;
  averageScore: number;
  tier: "needs-push" | "good" | "fabulous" | "extreme";
  tierLabel: string;
  message: string;
  daysLogged: number;
  totalSittingHours: number;
  mlDaysCompleted: number;
  rustDaysCompleted: number;
  waterLitresDrank: number;
  gymSessionsDone: number;
}
