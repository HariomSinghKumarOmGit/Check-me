import {
  ActiveAlarm,
  AlarmCategory,
  AlarmCategoryPreference,
  AlarmPreferences,
  AlarmToneId,
  BuiltinAlarmToneId,
  PhonePushControlPreferences,
  SocialPlatform,
  UploadReminderKind,
  UploadReminderRule,
} from "@/types/tracker";
import type { DailyAlarmSlot } from "@/lib/sleepSchedule";

export interface BuiltinToneMeta {
  id: BuiltinAlarmToneId;
  label: string;
  description: string;
}

export const BUILTIN_ALARM_TONES: BuiltinToneMeta[] = [
  {
    id: "double_pulse",
    label: "Double Pulse",
    description: "Sharp modern two-beat buzz with haptic rhythm",
  },
  {
    id: "classic_alarm",
    label: "Classic Alarm",
    description: "Crisp digital bedside clock beep-beep-beep",
  },
  {
    id: "soft_chime",
    label: "Soft Chime",
    description: "Warm ascending harmonic chime for gentle reminders",
  },
  {
    id: "urgent_siren",
    label: "Urgent Siren",
    description: "High-visibility sweep for errors & must-act resets",
  },
  {
    id: "calm_bell",
    label: "Calm Bell",
    description: "Resonant singing bell for logs & reflection",
  },
];

export const ALARM_CATEGORY_META: Record<
  AlarmCategory,
  { label: string; description: string }
> = {
  daily: {
    label: "Daily Focus Alarms",
    description: "6 sleep-derived Reset-to-Work & check-in alarms",
  },
  upload_log: {
    label: "Upload & Daily Logs",
    description: "Upload today, 1st log, 2nd log & what's in mind",
  },
  automation_error: {
    label: "Automation Errors",
    description: "Failed posts, dead-letter queue & Chrome needs human",
  },
  start_automation: {
    label: "Start Automation",
    description: "Reminders when runner or Chrome profiles need starting",
  },
  custom: {
    label: "Custom Timers",
    description: "Your scheduled timers & priority alerts",
  },
};

export const UPLOAD_REMINDER_META: Record<
  UploadReminderKind,
  { label: string; badge: string; defaultMessage: string; defaultSpoken: string }
> = {
  upload_today: {
    label: "I need to upload today",
    badge: "Upload",
    defaultMessage:
      "I need to upload today — log 1st half, 2nd half, what's in mind, and pick what to post on.",
    defaultSpoken:
      "Reminder. You need to upload today. Open quick capture to write your logs and choose what to post on.",
  },
  first_log: {
    label: "1st Log Check-in",
    badge: "1st Log",
    defaultMessage:
      "Time to write your 1st log — capture what you shipped in the first half.",
    defaultSpoken: "Time for your first log. Write what you worked on this morning.",
  },
  second_log: {
    label: "2nd Log Check-in",
    badge: "2nd Log",
    defaultMessage:
      "Time to write your 2nd log, what's in mind, and pick what to post on today.",
    defaultSpoken:
      "Time for your second log. Note what is in your mind and choose which platforms to post on.",
  },
  whats_in_mind: {
    label: "What's in mind",
    badge: "Idea",
    defaultMessage:
      "Quick thought capture — what's in your mind to post or clip today?",
    defaultSpoken: "Quick thought capture. What is in your mind to post today?",
  },
};

export const SOCIAL_PLATFORM_OPTIONS: Array<{
  id: SocialPlatform;
  label: string;
  short: string;
}> = [
  { id: "x", label: "X / Twitter", short: "X" },
  { id: "linkedin", label: "LinkedIn", short: "LinkedIn" },
  { id: "youtube", label: "YouTube", short: "YouTube" },
  { id: "reddit", label: "Reddit", short: "Reddit" },
  { id: "substack", label: "Substack", short: "Substack" },
];

export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function createDefaultUploadReminders(): UploadReminderRule[] {
  return [
    {
      id: "default-first-log",
      kind: "first_log",
      label: "1st Log Check-in",
      timeHHMM: "14:30",
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      message: UPLOAD_REMINDER_META.first_log.defaultMessage,
      speakText: UPLOAD_REMINDER_META.first_log.defaultSpoken,
      enabled: true,
    },
    {
      id: "default-upload-today",
      kind: "upload_today",
      label: "I need to upload today",
      timeHHMM: "19:30",
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      message: UPLOAD_REMINDER_META.upload_today.defaultMessage,
      speakText: UPLOAD_REMINDER_META.upload_today.defaultSpoken,
      enabled: true,
    },
    {
      id: "default-second-log",
      kind: "second_log",
      label: "2nd Log & Pick Platforms",
      timeHHMM: "21:00",
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      message: UPLOAD_REMINDER_META.second_log.defaultMessage,
      speakText: UPLOAD_REMINDER_META.second_log.defaultSpoken,
      enabled: true,
    },
  ];
}

export function createDefaultPhonePushPreferences(): PhonePushControlPreferences {
  return {
    enabled: true,
    pushOnlyMode: true,
    workCheckinEnabled: true,
    workCheckinIntervalMinutes: 5,
    workCheckinStartHHMM: "08:00",
    workCheckinEndHHMM: "23:00",
    quietHoursEnabled: false,
    quietHoursStartHHMM: "23:30",
    quietHoursEndHHMM: "06:30",
    cooldownMinutes: 0,
    quickActionsEnabled: true,
    snoozeMinutes: 15,
  };
}

export function createDefaultAlarmPreferences(): AlarmPreferences {
  return {
    volume: 0.8,
    defaultTone: "double_pulse",
    snoozeMinutes: 5,
    quietDuringSleep: true,
    ttsEnabled: false,
    ttsRate: 1.0,
    defaultPostPlatforms: ["x", "linkedin"],
    categories: {
      daily: {
        enabled: true,
        tone: "double_pulse",
        durationSeconds: 30,
        speakEnabled: false,
        vibrate: true,
      },
      upload_log: {
        enabled: true,
        tone: "calm_bell",
        durationSeconds: 45,
        speakEnabled: true,
        vibrate: true,
      },
      automation_error: {
        enabled: true,
        tone: "urgent_siren",
        durationSeconds: 60,
        speakEnabled: true,
        vibrate: true,
      },
      start_automation: {
        enabled: true,
        tone: "classic_alarm",
        durationSeconds: 45,
        speakEnabled: true,
        vibrate: true,
      },
      custom: {
        enabled: true,
        tone: "soft_chime",
        durationSeconds: 30,
        speakEnabled: false,
        vibrate: true,
      },
    },
    uploadReminders: createDefaultUploadReminders(),
    automationAlerts: {
      enabled: true,
      alertOnErrors: true,
      alertOnNeedsHuman: true,
      alertOnNeedsStart: true,
      dailyStartCheckTimeHHMM: "10:00",
      alertedIds: [],
    },
    phonePush: createDefaultPhonePushPreferences(),
  };
}

export function mergeAlarmPreferences(
  saved?: Partial<AlarmPreferences> | null
): AlarmPreferences {
  const defaults = createDefaultAlarmPreferences();
  if (!saved) return defaults;

  const mergedCategories = { ...defaults.categories };
  (Object.keys(defaults.categories) as AlarmCategory[]).forEach((cat) => {
    mergedCategories[cat] = {
      ...defaults.categories[cat],
      ...(saved.categories?.[cat] || {}),
    };
  });

  return {
    ...defaults,
    ...saved,
    volume:
      typeof saved.volume === "number"
        ? Math.max(0, Math.min(1, saved.volume))
        : defaults.volume,
    snoozeMinutes:
      typeof saved.snoozeMinutes === "number" && saved.snoozeMinutes > 0
        ? Math.min(60, Math.round(saved.snoozeMinutes))
        : defaults.snoozeMinutes,
    ttsRate:
      typeof saved.ttsRate === "number"
        ? Math.max(0.7, Math.min(1.4, saved.ttsRate))
        : defaults.ttsRate,
    defaultPostPlatforms: Array.isArray(saved.defaultPostPlatforms)
      ? saved.defaultPostPlatforms
      : defaults.defaultPostPlatforms,
    categories: mergedCategories,
    uploadReminders: Array.isArray(saved.uploadReminders)
      ? saved.uploadReminders
      : defaults.uploadReminders,
    automationAlerts: {
      ...defaults.automationAlerts,
      ...(saved.automationAlerts || {}),
      alertedIds: Array.isArray(saved.automationAlerts?.alertedIds)
        ? saved.automationAlerts.alertedIds.slice(-100)
        : defaults.automationAlerts.alertedIds,
    },
    phonePush: {
      ...createDefaultPhonePushPreferences(),
      ...(saved.phonePush || {}),
    },
  };
}

export function getEffectiveAlarmPlaybackConfig(
  prefs: AlarmPreferences,
  alarm: Pick<
    ActiveAlarm,
    "category" | "toneOverride" | "durationSeconds" | "speakText" | "title" | "body" | "dailyType"
  >
): {
  tone: AlarmToneId;
  fallbackTone: BuiltinAlarmToneId;
  volume: number;
  vibrate: boolean;
  durationSeconds: number;
  speakText?: string;
} {
  const catPref: AlarmCategoryPreference =
    prefs.categories[alarm.category] || prefs.categories.daily;
  const tone = alarm.toneOverride || catPref.tone || prefs.defaultTone;
  const fallbackTone: BuiltinAlarmToneId = BUILTIN_ALARM_TONES.some(
    (t) => t.id === prefs.defaultTone
  )
    ? (prefs.defaultTone as BuiltinAlarmToneId)
    : "double_pulse";

  // Keep daily 3m reset alarms at their full 180s unless overridden via category > 30
  const baseDuration =
    alarm.category === "daily" && alarm.dailyType === "reset"
      ? alarm.durationSeconds || 180
      : alarm.durationSeconds || catPref.durationSeconds || 30;

  const shouldSpeak = Boolean(prefs.ttsEnabled || catPref.speakEnabled);
  const speakText = shouldSpeak
    ? (alarm.speakText || `${alarm.title}. ${alarm.body}`)
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
        .trim()
    : undefined;

  return {
    tone,
    fallbackTone,
    volume: prefs.volume,
    vibrate: catPref.vibrate,
    durationSeconds: Math.max(5, Math.min(300, baseDuration)),
    speakText,
  };
}

export function dailySlotToActiveAlarm(slot: DailyAlarmSlot): ActiveAlarm {
  return {
    kind: "daily",
    uid: `daily-${slot.id}`,
    slotId: slot.id,
    dailyType: slot.type,
    half: slot.half,
    category: "daily",
    title: slot.title,
    body: slot.body,
    label: slot.label,
    scheduledTimeStr: slot.scheduledTimeStr,
    durationSeconds: slot.durationSeconds,
  };
}

export function isDayAllowed(daysOfWeek: number[] | undefined, date: Date = new Date()): boolean {
  if (!daysOfWeek || daysOfWeek.length === 0) return true;
  return daysOfWeek.includes(date.getDay());
}

export function formatWeekdaysSummary(daysOfWeek: number[] | undefined): string {
  if (!daysOfWeek || daysOfWeek.length === 0 || daysOfWeek.length === 7) {
    return "Every day";
  }
  const sorted = [...new Set(daysOfWeek)].sort((a, b) => a - b);
  if (sorted.length === 5 && sorted.join(",") === "1,2,3,4,5") return "Weekdays";
  if (sorted.length === 2 && sorted.join(",") === "0,6") return "Weekends";
  return sorted.map((d) => WEEKDAY_LABELS[d] || "").filter(Boolean).join(", ");
}

export function formatTime24To12(timeHHMM: string): string {
  if (!timeHHMM || !timeHHMM.includes(":")) return timeHHMM || "";
  const [hRaw, mRaw] = timeHHMM.split(":").map((n) => parseInt(n, 10));
  if (isNaN(hRaw) || isNaN(mRaw)) return timeHHMM;
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(mRaw).padStart(2, "0")} ${period}`;
}
