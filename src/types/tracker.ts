export interface MLDayPlan {
  day: number;
  title: string;
  startVid: number;
  endVid: number;
  minutes: number;
  topics: string;
  videoUrl?: string;
  playlistUrl?: string;
  phase: "foundation" | "ml_core";
  badge?: string;
  notes?: string;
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

export interface GymLogEntry {
  exercise: string;
  sets: string;
  reps: string;
  weight: string;
  notes: string;
}

export type AlarmSlotId =
  | "half1-reset"
  | "half1-check1"
  | "half1-check2"
  | "half2-reset"
  | "half2-check1"
  | "half2-check2";

export type BuiltinAlarmToneId =
  | "classic_alarm"
  | "soft_chime"
  | "double_pulse"
  | "urgent_siren"
  | "calm_bell";

/** Either a built-in tone ID or `"custom:<id>"` referencing an IndexedDB audio clip. */
export type AlarmToneId = BuiltinAlarmToneId | `custom:${string}`;

export type AlarmCategory =
  | "daily"
  | "upload_log"
  | "automation_error"
  | "start_automation"
  | "custom";

export interface AlarmCategoryPreference {
  enabled: boolean;
  tone: AlarmToneId;
  durationSeconds: number;
  speakEnabled: boolean;
  vibrate: boolean;
}

export type UploadReminderKind =
  | "upload_today"
  | "first_log"
  | "second_log"
  | "whats_in_mind";

export interface UploadReminderRule {
  id: string;
  kind: UploadReminderKind;
  label: string;
  timeHHMM: string; // "HH:mm" 24-hour IST
  daysOfWeek: number[]; // 0=Sun..6=Sat (empty means every day)
  message: string;
  enabled: boolean;
  tone?: AlarmToneId;
  speakText?: string;
  lastTriggeredDate?: string;
}

export interface AutomationAlertPreferences {
  enabled: boolean;
  alertOnErrors: boolean;
  alertOnNeedsHuman: boolean;
  alertOnNeedsStart: boolean;
  dailyStartCheckTimeHHMM: string;
  lastStartCheckDate?: string;
  alertedIds: string[];
}

export interface PhonePushControlPreferences {
  enabled: boolean;
  /** Suppresses in-app modal/audio popups and pushes directly to phone notifications. */
  pushOnlyMode: boolean;
  /** Enables exact 5-min (or configurable) "Are you working?" direct-to-phone push check-ins. */
  workCheckinEnabled: boolean;
  workCheckinIntervalMinutes: number; // 5 | 10 | 15 | 30
  workCheckinStartHHMM: string; // "HH:mm" IST
  workCheckinEndHHMM: string; // "HH:mm" IST
  quietHoursEnabled: boolean;
  quietHoursStartHHMM: string; // "HH:mm" IST
  quietHoursEndHHMM: string; // "HH:mm" IST
  cooldownMinutes: number; // 0 = no cooldown
  quickActionsEnabled: boolean; // Working / Not working / Snooze 15m
  snoozeMinutes: number;
  lastSentAt?: string;
  lastWorkCheckinSentAt?: string;
  lastStatusMessage?: string;
}

export interface AlarmPreferences {
  volume: number; // 0..1
  defaultTone: AlarmToneId;
  snoozeMinutes: number;
  quietDuringSleep: boolean;
  ttsEnabled: boolean;
  ttsRate: number; // 0.7..1.4
  defaultPostPlatforms: SocialPlatform[];
  categories: Record<AlarmCategory, AlarmCategoryPreference>;
  uploadReminders: UploadReminderRule[];
  automationAlerts: AutomationAlertPreferences;
  phonePush?: PhonePushControlPreferences;
}

export type ActiveAlarmKind =
  | "daily"
  | "custom"
  | "priority"
  | "upload_log"
  | "automation_error"
  | "start_automation"
  | "work_checkin";

export interface ActiveAlarm {
  kind: ActiveAlarmKind;
  /** Unique identifier for snooze/dedup/logging (only DailyAlarm uses AlarmSlotId). */
  uid: string;
  /** Present ONLY when kind === "daily". Prevents custom timers from overwriting real workCheckins. */
  slotId?: AlarmSlotId;
  /** For daily reset vs checkin UI mode. */
  dailyType?: "reset" | "checkin";
  half?: 1 | 2;
  /** Category used to look up tone/volume/duration/TTS/vibrate preferences. */
  category: AlarmCategory;
  title: string;
  body: string;
  label: string;
  scheduledTimeStr: string;
  durationSeconds: number;
  toneOverride?: AlarmToneId;
  speakText?: string;
  /** For kind === "upload_log" quick-capture focus */
  uploadKind?: UploadReminderKind;
  /** Optional deep-link context */
  customTimerId?: string;
  priorityId?: string;
  alertId?: string;
}

export type WorkCheckinStatus = "working" | "not_working" | "missed";

export interface WorkCheckinEntry {
  slotId: AlarmSlotId;
  status: WorkCheckinStatus;
  respondedAt: string; // ISO timestamp
}

export interface CustomMilestoneItem {
  id: string;
  title: string;
  subtitle?: string;
  completed: boolean;
}

export interface DailyTrackingRecord {
  date: string; // YYYY-MM-DD
  
  // Track A: CampusX ML (Day 1-20)
  mlCompleted: boolean;
  mlDayNumber: number;
  
  // Track B: Rust (Day 1-20)
  rustCompleted: boolean;
  rustDayNumber: number;
  
  // First Half Notes: What was done vs what didn't get done
  syllabusNotes: string;
  firstHalfLog?: string;

  // Second Half: Sitting Hours (deep-work time: 4-6 hr target, 40 points)
  sittingMinutes: number; // in minutes
  sittingCompleted?: boolean;
  // Second Half Notes: What was done vs what didn't get done
  sittingNotes: string;
  secondHalfLog?: string;

  // Stream tracking (duration & recap notes for automated clips/posts)
  streamMinutes?: number;
  streamSummary?: string;
  streamUrl?: string;

  // Quick-capture upload & reflection fields (populated via upload/log alarm prompt)
  whatsInMind?: string;
  postOnPlatforms?: SocialPlatform[];
  uploadIntentToday?: boolean;
  uploadRemindersTriggeredToday?: string[];

  // Night Schedule & Sleep Tracker
  sleepStartTime?: string;       // Bedtime timestamp (ISO)
  sleepEndTime?: string;         // Wake-up timestamp (ISO)
  sleepDurationMinutes?: number; // Total sleep in minutes
  halfTime?: string;             // ISO or time string when 1st half ends
  firstHalfNotified?: boolean;   // Whether midday push notification was sent
  secondHalfNotified?: boolean;  // Whether evening push notification was sent
  wakeRemindersSent?: number[];  // 4-hour intervals already notified today (e.g. [4, 8, 12, 16])
  lastWakeReminderSentAt?: string; // ISO string when last wake notification was sent
  wakeRemindersSentCount?: number; // Count of 4-hour wake reminders dispatched today
  mandatoryRemindersSent?: string[]; // Mandatory scheduled times sent today: ["7am", "1230pm", "530pm", "9pm"]
  alarmsTriggeredToday?: AlarmSlotId[]; // 6 daily alarm slots already triggered today
  workCheckins?: Partial<Record<AlarmSlotId, WorkCheckinEntry>>; // Responses for the 4 working-or-not check-ins

  // Small Extra: College study (1 hour/day, skippable before 1 Dec, required from 1 Dec)
  collegeMinutes: number;
  collegeCompleted: boolean;
  collegeSkipped?: boolean;
  examUnitsCompleted?: number[]; // Unit numbers (1-4) completed for upcoming exam (<= Dec 26)

  // Small Extra: Gym (active from 1 Dec only, hidden before 1 Dec)
  gymCompleted: boolean;
  gymLog?: GymLogEntry;

  // Water tracking (e.g. 1/4 bottles)
  waterBottles?: number;

  // Dismissed top exam reminder for this specific date
  dismissedExamReminder?: boolean;
  dismissedEveningNudge?: boolean;

  // Additional custom milestones
  customMilestones?: CustomMilestoneItem[];

  // Custom display order of active checklist items (e.g. "ml", "rust", "water", "custom:<id>")
  taskOrder?: string[];

  // Built-in task IDs from a past day that were moved to Today
  movedToTodayTasks?: string[];

  updatedAt?: string;
}

export type CustomTimerMode = "simple" | "buzz_30s" | "buzz_3m";

export interface CustomScheduledTimer {
  id: string;
  label: string;
  timeHHMM: string; // "HH:mm" 24-hour format
  mode: CustomTimerMode;
  enabled: boolean;
  repeatDaily: boolean;
  daysOfWeek?: number[]; // optional 0=Sun..6=Sat filter
  tone?: AlarmToneId;
  durationSeconds?: number;
  speakText?: string;
  lastTriggeredDate?: string; // YYYY-MM-DD
}

export interface ScheduledPriority {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  enabled: boolean;
  timerTimeHHMM?: string;
  timerMode?: CustomTimerMode;
  lastTriggeredDate?: string;
}

export interface AppSettings {
  theme: "system" | "light" | "dark";
  appName?: string;
  userAvatarLetter?: string;
  reminderIntervalHours: number; // default 4
  examDate: string; // default "2026-12-16"
  examReminderTitle?: string; // e.g. "Prepare for DSA midterm"
  startDate: string; // default "2026-11-16"
  incomeGoal: string; // "₹2L" (only in Settings)
  syncPasscode: string;
  customTimers?: CustomScheduledTimer[];
  scheduledPriorities?: ScheduledPriority[];
  alarmPreferences?: AlarmPreferences;
  defaultTaskOrder?: string[];
  weights: {
    ml: number;        // 30
    rust: number;      // 10
    sitting: number;   // 40 (sit empty 4-6 hr)
    college: number;   // 10
    gym: number;       // 6
    water: number;     // 4
    syllabus?: number; // legacy 40
  };
  integrations: {
    googleCalendar: boolean;
    googleAuth: boolean;
  };
}

export interface PushSubscriptionItem {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
}

export interface ActiveSleepSession {
  isSleeping: boolean;
  startedAt: string; // ISO string when user tapped "I'm going to sleep"
  forDate: string;   // YYYY-MM-DD
}

export type SocialPlatform = "x" | "linkedin" | "youtube" | "reddit" | "substack";

export type ChromeProfileStatus =
  | "stopped"
  | "starting"
  | "running_hidden"
  | "running_visible"
  | "needs_human"
  | "done"
  | "error";

export interface ChromeProfileInfo {
  id: string;
  label: string;
  category: string;
  platform: SocialPlatform | "gemini" | "custom";
  startUrl: string;
  currentUrl: string;
  title?: string;
  port: number;
  status: ChromeProfileStatus;
  statusMessage: string;
  boxEnabled: boolean;
  isVisible: boolean;
  pid?: number;
  lastUpdated: string;
  screenshotDataUrl?: string | null;
}

export type BrandVoicePreset =
  | "builder_log"
  | "study_streak"
  | "dev_meme"
  | "thread_mode";

export type AutomationPostStatus =
  | "scheduled"
  | "published"
  | "failed"
  | "dead_letter";

export interface AutomationPost {
  id: string;
  date: string; // YYYY-MM-DD
  platform: SocialPlatform;
  preset: BrandVoicePreset;
  content: string;
  cardTitle?: string;
  isEvergreen?: boolean;
  status: AutomationPostStatus;
  attempts: number;
  errorMessage?: string;
  scheduledFor?: string; // ISO
  publishedAt?: string; // ISO
  externalId?: string;
}

export interface AutomationErrorAlert {
  id: string;
  platform: SocialPlatform | "system";
  title: string;
  message: string;
  createdAt: string; // ISO
  read: boolean;
  postId?: string;
}

export interface StreamSessionEntry {
  id: string;
  title: string;
  videoId?: string;
  url?: string;
  startedAt: string; // ISO
  durationMinutes: number;
  speedFactor: number; // e.g. 8 or 16
  clipTargetSeconds: number; // e.g. 45 or 60
  status: "detected" | "queued" | "clipped" | "posted" | "failed";
  summary?: string;
}

export interface AutomationConfig {
  enabled: boolean;
  alwaysOnFallback: boolean; // Post evergreen updates even if no log today
  hybridGeminiCaptions: boolean; // Use Gemini free API only for visuals/captions
  activePreset: BrandVoicePreset;
  postingTimeIST: string; // e.g. "21:30"
  youtubeChannelHandle: string; // e.g. "@yourchannel"
  youtubeChannelId?: string;
  xHandle: string;
  linkedinHandle: string;
  redditHandle?: string;
  substackHandle?: string;
  platforms: {
    x: boolean;
    linkedin: boolean;
    youtube: boolean;
    reddit?: boolean;
    substack?: boolean;
  };
  defaultClipSpeed: number; // e.g. 12x fast-forward
  defaultClipDurationSec: number; // e.g. 45s
  posts: AutomationPost[];
  alerts: AutomationErrorAlert[];
  streams: StreamSessionEntry[];
  lastRunAt?: string;
}

export interface StudyState {
  version: number;
  lastSyncedAt?: string;
  settings: AppSettings;
  dailyRecords: Record<string, DailyTrackingRecord>;
  pushSubscriptions?: PushSubscriptionItem[];
  activeSleep?: ActiveSleepSession | null;
  automation?: AutomationConfig;
}

export interface DailyScoreResult {
  date: string;
  mlScore: number;          // 30 pts (ML learning)
  rustScore: number;        // 10 pts (Rust learning)
  sittingScore: number;     // 40 pts (Sit empty 4-6 hr)
  collegeScore: number;     // 10 pts (College studies)
  gymScore: number;         // 6 pts (Gym)
  waterScore: number;       // 4 pts (Drink water)
  syllabusScore: number;    // mlScore + rustScore (40 pts)
  totalScore: number;       // 0 to 100 percentage
  label: "Needs work" | "Good" | "Fabulous" | "Peak - your absolute best";
}

export interface WeekScoreSummary {
  weekNumber: number;
  label: string;
  startDate: string;
  endDate: string;
  days: {
    date: string;
    dayName: string; // Mon, Tue, ...
    dayOfMonth: number;
    score: number;
    record: DailyTrackingRecord;
    isToday: boolean;
  }[];
  averageScore: number;
  tierLabel: "Needs work" | "Good" | "Fabulous" | "Peak - your absolute best";
}
