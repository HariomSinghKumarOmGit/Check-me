"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlarmClock,
  AlertTriangle,
  ChevronDown,
  Music,
  PenLine,
  Play,
  PlayCircle,
  Plus,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import {
  ActiveAlarm,
  AlarmCategory,
  AlarmPreferences,
  AlarmToneId,
  BuiltinAlarmToneId,
  UploadReminderKind,
  UploadReminderRule,
} from "@/types/tracker";
import {
  ALARM_CATEGORY_META,
  BUILTIN_ALARM_TONES,
  dailySlotToActiveAlarm,
  formatTime24To12,
  formatWeekdaysSummary,
  mergeAlarmPreferences,
  UPLOAD_REMINDER_META,
  WEEKDAY_LABELS,
} from "@/lib/alarmDefaults";
import {
  CustomAlarmClipMeta,
  deleteCustomAlarmClip,
  formatAudioSize,
  listCustomAlarmClips,
  previewAlarmTone,
  saveCustomAlarmClip,
} from "@/lib/alarmAudio";
import { calculateSixDailyAlarms } from "@/lib/sleepSchedule";
import { showBrowserNotification } from "@/lib/notifications";
import { PhonePushControlPanel } from "@/components/PhonePushControlPanel";

interface AlarmSettingsSectionProps {
  preferences?: AlarmPreferences;
  onUpdatePreferences: (next: AlarmPreferences) => void;
  onTriggerAlarm?: (alarm: ActiveAlarm) => void;
  onCloseSheet?: () => void;
  sleepStartTime?: string;
  sleepEndTime?: string;
  todayStr: string;
}

export const AlarmSettingsSection: React.FC<AlarmSettingsSectionProps> = ({
  preferences,
  onUpdatePreferences,
  onTriggerAlarm,
  onCloseSheet,
  sleepStartTime,
  sleepEndTime,
  todayStr,
}) => {
  const prefs = mergeAlarmPreferences(preferences);
  const [clips, setClips] = useState<CustomAlarmClipMeta[]>([]);
  const [uploadStatus, setUploadStatus] = useState<string>("");
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const stopPreviewRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [openUploadRules, setOpenUploadRules] = useState(true);
  const [openAutoAlerts, setOpenAutoAlerts] = useState(false);
  const [openCategories, setOpenCategories] = useState(false);

  // Add Upload/Log rule state
  const [newRuleKind, setNewRuleKind] = useState<UploadReminderKind>("upload_today");
  const [newRuleLabel, setNewRuleLabel] = useState("I need to upload today");
  const [newRuleTime, setNewRuleTime] = useState("20:00");
  const [newRuleDays, setNewRuleDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [newRuleMsg, setNewRuleMsg] = useState(UPLOAD_REMINDER_META.upload_today.defaultMessage);
  const [newRuleTone, setNewRuleTone] = useState<string>("");

  useEffect(() => {
    listCustomAlarmClips().then(setClips);
    return () => {
      stopPreviewRef.current?.();
    };
  }, []);

  const stopPreview = () => {
    stopPreviewRef.current?.();
    stopPreviewRef.current = null;
    setPreviewingId(null);
  };

  const playPreview = (tone: AlarmToneId, key: string, speakText?: string) => {
    if (previewingId === key) {
      stopPreview();
      return;
    }
    stopPreview();
    setPreviewingId(key);
    const fallbackTone: BuiltinAlarmToneId = BUILTIN_ALARM_TONES.some(
      (t) => t.id === prefs.defaultTone
    )
      ? (prefs.defaultTone as BuiltinAlarmToneId)
      : "double_pulse";
    stopPreviewRef.current = previewAlarmTone({
      tone,
      fallbackTone,
      volume: prefs.volume,
      vibrate: true,
      speakText,
      ttsRate: prefs.ttsRate,
      durationSeconds: 4,
      onStop: () => setPreviewingId(null),
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setUploadStatus("Saving custom audio...");
      const meta = await saveCustomAlarmClip(file);
      const nextList = await listCustomAlarmClips();
      setClips(nextList);
      onUpdatePreferences({
        ...prefs,
        defaultTone: `custom:${meta.id}`,
      });
      setUploadStatus(`Saved & set as default: "${meta.name}"`);
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : "Could not save audio file.");
    }
  };

  const handleDeleteClip = async (clip: CustomAlarmClipMeta) => {
    stopPreview();
    try {
      await deleteCustomAlarmClip(clip.id);
      const nextList = await listCustomAlarmClips();
      setClips(nextList);
      const clipToneId: AlarmToneId = `custom:${clip.id}`;
      const nextCats = { ...prefs.categories };
      (Object.keys(nextCats) as AlarmCategory[]).forEach((cat) => {
        if (nextCats[cat].tone === clipToneId) {
          nextCats[cat] = { ...nextCats[cat], tone: "double_pulse" };
        }
      });
      onUpdatePreferences({
        ...prefs,
        defaultTone: prefs.defaultTone === clipToneId ? "double_pulse" : prefs.defaultTone,
        categories: nextCats,
        uploadReminders: prefs.uploadReminders.map((r) =>
          r.tone === clipToneId ? { ...r, tone: undefined } : r
        ),
      });
      setUploadStatus(`Deleted "${clip.name}"`);
    } catch {
      setUploadStatus("Failed to delete audio clip.");
    }
  };

  const handleAddUploadRule = () => {
    if (!newRuleTime) return;
    const meta = UPLOAD_REMINDER_META[newRuleKind];
    const entry: UploadReminderRule = {
      id: `upload-${Date.now()}`,
      kind: newRuleKind,
      label: newRuleLabel.trim() || meta.label,
      timeHHMM: newRuleTime,
      daysOfWeek: newRuleDays.length > 0 ? newRuleDays : [0, 1, 2, 3, 4, 5, 6],
      message: newRuleMsg.trim() || meta.defaultMessage,
      speakText: meta.defaultSpoken,
      enabled: true,
      ...(newRuleTone ? { tone: newRuleTone as AlarmToneId } : {}),
    };
    onUpdatePreferences({
      ...prefs,
      uploadReminders: [...prefs.uploadReminders, entry],
    });
    setUploadStatus(`Added "${entry.label}" at ${formatTime24To12(entry.timeHHMM)}`);
  };

  const fireTestAlert = (kind: "upload_today" | "first_log" | "second_log" | "automation_error" | "start_automation" | "checkin" | "reset") => {
    stopPreview();
    if (!onTriggerAlarm) return;

    if (kind === "upload_today" || kind === "first_log" || kind === "second_log") {
      const meta = UPLOAD_REMINDER_META[kind];
      showBrowserNotification(meta.label, {
        body: meta.defaultMessage,
        tag: `test-${kind}-${Date.now()}`,
      });
      onTriggerAlarm({
        kind: "upload_log",
        uid: `test-${kind}-${Date.now()}`,
        category: "upload_log",
        title: meta.label,
        body: meta.defaultMessage,
        label: meta.badge,
        scheduledTimeStr: "Test",
        durationSeconds: prefs.categories.upload_log.durationSeconds,
        speakText: meta.defaultSpoken,
        uploadKind: kind,
      });
      onCloseSheet?.();
      return;
    }

    if (kind === "automation_error") {
      const title = "Something Went Wrong: Post Failed";
      const body = "X/LinkedIn Chrome box needs human check or a queued post failed.";
      showBrowserNotification(title, { body, tag: `test-err-${Date.now()}` });
      onTriggerAlarm({
        kind: "automation_error",
        uid: `test-err-${Date.now()}`,
        category: "automation_error",
        title,
        body,
        label: "Error Test",
        scheduledTimeStr: "Test",
        durationSeconds: prefs.categories.automation_error.durationSeconds,
      });
      onCloseSheet?.();
      return;
    }

    if (kind === "start_automation") {
      const title = "Need to Start Automation";
      const body = "Your Chrome automation boxes are stopped. Open Control Panel to start them.";
      showBrowserNotification(title, { body, tag: `test-start-${Date.now()}` });
      onTriggerAlarm({
        kind: "start_automation",
        uid: `test-start-${Date.now()}`,
        category: "start_automation",
        title,
        body,
        label: "Start Test",
        scheduledTimeStr: "Test",
        durationSeconds: prefs.categories.start_automation.durationSeconds,
      });
      onCloseSheet?.();
      return;
    }

    const slots = calculateSixDailyAlarms(sleepStartTime, sleepEndTime, todayStr);
    const target =
      kind === "reset"
        ? slots.find((s) => s.type === "reset") || slots[0]
        : slots.find((s) => s.type === "checkin") || slots[1];
    if (target) {
      onTriggerAlarm(dailySlotToActiveAlarm(target));
      onCloseSheet?.();
    }
  };

  const renderToneSelectOptions = () => (
    <>
      <optgroup label="Built-in Defaults">
        {BUILTIN_ALARM_TONES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </optgroup>
      {clips.length > 0 && (
        <optgroup label="My Custom Audio">
          {clips.map((c) => (
            <option key={c.id} value={`custom:${c.id}`}>
              {c.name}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );

  return (
    <div className="space-y-3">
      {/* 0. Direct-to-Phone Push Control (Synced to Supabase / GitHub Actions) */}
      <PhonePushControlPanel
        preferences={prefs}
        onUpdatePreferences={onUpdatePreferences}
      />

      {/* 1. Sound, Custom Audio & Voice Card */}
      <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Music className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                Alarm Sounds &amp; Custom Audio
              </h3>
              <p className="text-[10px] text-zinc-500">
                Pick a built-in default or upload your own MP3/WAV/M4A (stored offline on device)
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-xs px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Add Custom Alarm</span>
          </button>
        </div>

        {/* Built-in Defaults */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {BUILTIN_ALARM_TONES.map((tone) => {
            const isDefault = prefs.defaultTone === tone.id;
            const isPlaying = previewingId === tone.id;
            return (
              <div
                key={tone.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors ${
                  isDefault
                    ? "bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700"
                    : "bg-white dark:bg-zinc-900/70 border-zinc-200/70 dark:border-zinc-700/60"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ ...prefs, defaultTone: tone.id })}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <span>{tone.label}</span>
                    {isDefault && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-indigo-600 text-white font-bold">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate">{tone.description}</div>
                </button>
                <button
                  type="button"
                  onClick={() => playPreview(tone.id, tone.id)}
                  aria-label={isPlaying ? `Stop ${tone.label}` : `Preview ${tone.label}`}
                  className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-200"
                >
                  {isPlaying ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                </button>
              </div>
            );
          })}
        </div>

        {/* Uploaded Custom Audio Clips */}
        {clips.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Your Uploaded Alarms ({clips.length})
            </div>
            {clips.map((clip) => {
              const toneId: AlarmToneId = `custom:${clip.id}`;
              const isDefault = prefs.defaultTone === toneId;
              const isPlaying = previewingId === toneId;
              return (
                <div
                  key={clip.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border ${
                    isDefault
                      ? "bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700"
                      : "bg-white dark:bg-zinc-900/70 border-zinc-200/70 dark:border-zinc-700/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ ...prefs, defaultTone: toneId })}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {clip.name} {isDefault ? "• Default" : ""}
                    </div>
                    <div className="text-[10px] text-zinc-400">{formatAudioSize(clip.size)} • Tap to set default</div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => playPreview(toneId, toneId)}
                      className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-100 flex items-center justify-center"
                      aria-label={`Play ${clip.name}`}
                    >
                      {isPlaying ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClip(clip)}
                      className="w-7 h-7 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center"
                      aria-label={`Delete ${clip.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Volume, Snooze, Quiet While Sleeping, TTS */}
        <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800 space-y-2.5 text-xs">
          <div className="flex items-center gap-3">
            <Volume2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 w-14">Volume</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={prefs.volume}
              onChange={(e) => onUpdatePreferences({ ...prefs, volume: Number(e.target.value) })}
              className="flex-1 accent-indigo-600"
            />
            <span className="font-mono text-[11px] w-9 text-right text-zinc-600 dark:text-zinc-300">
              {Math.round(prefs.volume * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">Snooze duration</span>
            <div className="flex items-center gap-1">
              {[2, 5, 10, 15].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdatePreferences({ ...prefs, snoozeMinutes: m })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                    prefs.snoozeMinutes === m
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-700/60 cursor-pointer">
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Quiet during sleep
              </span>
              <input
                type="checkbox"
                checked={prefs.quietDuringSleep}
                onChange={(e) => onUpdatePreferences({ ...prefs, quietDuringSleep: e.target.checked })}
                className="rounded text-indigo-600"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-700/60 cursor-pointer">
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Speak alerts aloud (TTS)
              </span>
              <input
                type="checkbox"
                checked={prefs.ttsEnabled}
                onChange={(e) => onUpdatePreferences({ ...prefs, ttsEnabled: e.target.checked })}
                className="rounded text-indigo-600"
              />
            </label>
          </div>

          {prefs.ttsEnabled && (
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Voice speed</span>
              <input
                type="range"
                min={0.8}
                max={1.3}
                step={0.05}
                value={prefs.ttsRate}
                onChange={(e) => onUpdatePreferences({ ...prefs, ttsRate: Number(e.target.value) })}
                className="flex-1 accent-indigo-600"
              />
              <button
                type="button"
                onClick={() =>
                  playPreview(
                    prefs.defaultTone,
                    "tts-test",
                    "Time to upload today. Write your first log, second log, and pick what to post on."
                  )
                }
                className="px-2 py-1 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 text-[10px] font-semibold text-zinc-700 dark:text-zinc-200"
              >
                Test Voice ({prefs.ttsRate.toFixed(2)}x)
              </button>
            </div>
          )}
        </div>

        {uploadStatus && (
          <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">{uploadStatus}</p>
        )}
      </div>

      {/* 2. One-Tap Test Bar for Every Alert Type */}
      <div className="p-3.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
          One-Tap Alert Tests
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "upload_today" as const, label: "Upload & Log", cls: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800" },
            { id: "first_log" as const, label: "1st Log", cls: "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800" },
            { id: "second_log" as const, label: "2nd Log", cls: "bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800" },
            { id: "automation_error" as const, label: "Error Alert", cls: "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800" },
            { id: "start_automation" as const, label: "Start Auto", cls: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" },
            { id: "checkin" as const, label: "30s Check", cls: "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800" },
            { id: "reset" as const, label: "3m Reset", cls: "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800" },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => fireTestAlert(btn.id)}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold hover:opacity-85 transition-opacity ${btn.cls}`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Upload & Daily Log Reminders */}
      <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 bg-indigo-50/25 dark:bg-indigo-950/15 overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenUploadRules((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <PenLine className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Upload, 1st/2nd Log &amp; Post Reminders
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
              {prefs.uploadReminders.filter((r) => r.enabled).length} on
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${openUploadRules ? "rotate-180" : ""}`} />
        </button>

        {openUploadRules && (
          <div className="px-4 pb-4 space-y-3">
            <p className="text-[11px] text-zinc-500">
              Fires a quick-capture prompt for 1st log, 2nd log, what&apos;s in mind, and which platforms to post on — keeping your To-Do screen clean.
            </p>

            {/* Existing rules */}
            <div className="space-y-1.5">
              {prefs.uploadReminders.map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-700/60 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {formatTime24To12(rule.timeHHMM)}
                      </span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {rule.label}
                      </span>
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">
                      {UPLOAD_REMINDER_META[rule.kind].badge} • {formatWeekdaysSummary(rule.daysOfWeek)}
                      {rule.tone ? " • Custom tone" : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdatePreferences({
                          ...prefs,
                          uploadReminders: prefs.uploadReminders.map((r) =>
                            r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                          ),
                        });
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        rule.enabled
                          ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                          : "bg-zinc-200 dark:bg-zinc-700 text-zinc-500"
                      }`}
                    >
                      {rule.enabled ? "On" : "Off"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePreferences({
                          ...prefs,
                          uploadReminders: prefs.uploadReminders.filter((r) => r.id !== rule.id),
                        })
                      }
                      aria-label="Delete reminder"
                      className="p-1 text-zinc-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add new upload/log reminder */}
            <div className="p-3 rounded-xl bg-white/80 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-700/60 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newRuleKind}
                  onChange={(e) => {
                    const k = e.target.value as UploadReminderKind;
                    setNewRuleKind(k);
                    setNewRuleLabel(UPLOAD_REMINDER_META[k].label);
                    setNewRuleMsg(UPLOAD_REMINDER_META[k].defaultMessage);
                  }}
                  className="text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5"
                >
                  <option value="upload_today">I need to upload today</option>
                  <option value="first_log">1st Log</option>
                  <option value="second_log">2nd Log</option>
                  <option value="whats_in_mind">What&apos;s in mind</option>
                </select>
                <input
                  type="time"
                  value={newRuleTime}
                  onChange={(e) => setNewRuleTime(e.target.value)}
                  className="text-xs font-mono bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5"
                />
              </div>

              <input
                type="text"
                value={newRuleLabel}
                onChange={(e) => setNewRuleLabel(e.target.value)}
                placeholder="Reminder title"
                className="w-full text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                <div className="flex items-center gap-1">
                  {WEEKDAY_LABELS.map((label, idx) => {
                    const active = newRuleDays.includes(idx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          setNewRuleDays((prev) =>
                            prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort()
                          )
                        }
                        className={`w-7 h-7 rounded-lg text-[10px] font-bold border transition-colors ${
                          active
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-500"
                        }`}
                      >
                        {label[0]}
                      </button>
                    );
                  })}
                </div>
                <select
                  value={newRuleTone}
                  onChange={(e) => setNewRuleTone(e.target.value)}
                  className="text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5"
                >
                  <option value="">Use Category Tone</option>
                  {renderToneSelectOptions()}
                </select>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddUploadRule}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Log Alarm</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Automation Error & Start Alerts */}
      <div className="rounded-2xl border border-rose-200/70 dark:border-rose-900/40 bg-rose-50/20 dark:bg-rose-950/10 overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenAutoAlerts((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Automation Error &amp; Start Alerts
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${openAutoAlerts ? "rotate-180" : ""}`} />
        </button>

        {openAutoAlerts && (
          <div className="px-4 pb-4 space-y-2 text-xs">
            {[
              { key: "enabled" as const, label: "Enable automation alerts" },
              { key: "alertOnErrors" as const, label: "Alert when a post fails / dead-letters" },
              { key: "alertOnNeedsHuman" as const, label: "Alert when Chrome needs human login / CAPTCHA" },
              { key: "alertOnNeedsStart" as const, label: "Daily check if automation needs starting" },
            ].map((row) => (
              <label
                key={row.key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-700/60 cursor-pointer"
              >
                <span className="text-zinc-700 dark:text-zinc-300">{row.label}</span>
                <input
                  type="checkbox"
                  checked={prefs.automationAlerts[row.key]}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...prefs,
                      automationAlerts: {
                        ...prefs.automationAlerts,
                        [row.key]: e.target.checked,
                      },
                    })
                  }
                  className="rounded text-rose-600"
                />
              </label>
            ))}

            {prefs.automationAlerts.alertOnNeedsStart && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-700/60">
                <span className="text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <PlayCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Daily start check time</span>
                </span>
                <input
                  type="time"
                  value={prefs.automationAlerts.dailyStartCheckTimeHHMM}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...prefs,
                      automationAlerts: {
                        ...prefs.automationAlerts,
                        dailyStartCheckTimeHHMM: e.target.value,
                      },
                    })
                  }
                  className="text-xs font-mono bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. Per-Category Sound & Duration Overrides */}
      <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenCategories((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <AlarmClock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Per-Category Sound &amp; Duration
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${openCategories ? "rotate-180" : ""}`} />
        </button>

        {openCategories && (
          <div className="px-4 pb-4 space-y-2">
            {(Object.keys(ALARM_CATEGORY_META) as AlarmCategory[]).map((cat) => {
              const meta = ALARM_CATEGORY_META[cat];
              const cp = prefs.categories[cat];
              const updateCat = (patch: Partial<typeof cp>) => {
                onUpdatePreferences({
                  ...prefs,
                  categories: {
                    ...prefs.categories,
                    [cat]: { ...cp, ...patch },
                  },
                });
              };
              return (
                <div
                  key={cat}
                  className="p-3 rounded-xl bg-white dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-700/60 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">{meta.label}</div>
                      <div className="text-[10px] text-zinc-400 truncate">{meta.description}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={cp.enabled}
                      onChange={(e) => updateCat({ enabled: e.target.checked })}
                      className="rounded text-indigo-600 shrink-0"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 items-center">
                    <select
                      value={cp.tone}
                      onChange={(e) => updateCat({ tone: e.target.value as AlarmToneId })}
                      className="col-span-2 text-[11px] bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1"
                    >
                      {renderToneSelectOptions()}
                    </select>
                    <select
                      value={cp.durationSeconds}
                      onChange={(e) => updateCat({ durationSeconds: Number(e.target.value) })}
                      className="text-[11px] bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1 font-mono"
                    >
                      <option value={15}>15s</option>
                      <option value={30}>30s</option>
                      <option value={45}>45s</option>
                      <option value={60}>60s</option>
                      <option value={180}>180s</option>
                    </select>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => updateCat({ speakEnabled: !cp.speakEnabled })}
                        className={`px-1.5 py-1 rounded-md text-[10px] font-semibold border ${
                          cp.speakEnabled
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-500"
                        }`}
                        title="Toggle spoken TTS alert for this category"
                      >
                        TTS
                      </button>
                      <button
                        type="button"
                        onClick={() => playPreview(cp.tone, `cat-${cat}`)}
                        aria-label={`Preview ${meta.label} tone`}
                        className="w-6 h-6 rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center"
                      >
                        {previewingId === `cat-${cat}` ? (
                          <Square className="w-2.5 h-2.5 fill-current" />
                        ) : (
                          <Play className="w-2.5 h-2.5 fill-current" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
