"use client";

import React from "react";
import { BellRing, Cloud, Moon, Smartphone, Zap } from "lucide-react";
import { AlarmPreferences, PhonePushControlPreferences } from "@/types/tracker";
import { createDefaultPhonePushPreferences } from "@/lib/alarmDefaults";

interface PhonePushControlPanelProps {
  preferences: AlarmPreferences;
  onUpdatePreferences: (next: AlarmPreferences) => void;
}

const INTERVAL_OPTIONS = [5, 10, 15, 30];
const COOLDOWN_OPTIONS = [0, 5, 15, 30];

export const PhonePushControlPanel: React.FC<PhonePushControlPanelProps> = ({
  preferences,
  onUpdatePreferences,
}) => {
  const pp: PhonePushControlPreferences = {
    ...createDefaultPhonePushPreferences(),
    ...(preferences.phonePush || {}),
  };

  const patchPhonePush = (patch: Partial<PhonePushControlPreferences>) => {
    onUpdatePreferences({
      ...preferences,
      phonePush: {
        ...pp,
        ...patch,
      },
    });
  };

  return (
    <div className="rounded-xl border border-indigo-500/25 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h4 className="text-xs font-semibold text-gray-900 dark:text-gray-100">
              Phone Push Control
            </h4>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Cloud className="w-2.5 h-2.5" />
              GitHub + Native
            </span>
          </div>
          <p className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
            Synced to Supabase. Local Mac runner can stay killed — cloud alerts run on GitHub Actions and exact 5-min check-ins push directly to your phone.
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
          <input
            type="checkbox"
            checked={pp.enabled}
            onChange={(e) => patchPhonePush({ enabled: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-gray-300 dark:bg-gray-700 rounded-full peer peer-checked:bg-indigo-600 transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
        </label>
      </div>

      <div className={pp.enabled ? "space-y-3" : "space-y-3 opacity-50 pointer-events-none"}>
        {/* Push-Only Mode & Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => patchPhonePush({ pushOnlyMode: !pp.pushOnlyMode })}
            className={`text-left rounded-lg border px-2.5 py-2 transition-colors ${
              pp.pushOnlyMode
                ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-900 dark:text-indigo-200"
                : "border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/40 text-gray-700 dark:text-gray-300"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold flex items-center gap-1">
                <BellRing className="w-3 h-3" />
                Push-Only Mode
              </span>
              <span className="text-[10px] font-medium">
                {pp.pushOnlyMode ? "ON" : "OFF"}
              </span>
            </div>
            <p className="text-[10px] opacity-80 mt-0.5">
              Push directly to phone without in-app alarm popups
            </p>
          </button>

          <button
            type="button"
            onClick={() => patchPhonePush({ quickActionsEnabled: !pp.quickActionsEnabled })}
            className={`text-left rounded-lg border px-2.5 py-2 transition-colors ${
              pp.quickActionsEnabled
                ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-900 dark:text-indigo-200"
                : "border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/40 text-gray-700 dark:text-gray-300"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold flex items-center gap-1">
                <Zap className="w-3 h-3" />
                Quick Actions
              </span>
              <span className="text-[10px] font-medium">
                {pp.quickActionsEnabled ? "ON" : "OFF"}
              </span>
            </div>
            <p className="text-[10px] opacity-80 mt-0.5">
              Working / Not working / Snooze {pp.snoozeMinutes || 15}m buttons
            </p>
          </button>
        </div>

        {/* 5-min "Are you working?" direct phone push */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/40 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-gray-900 dark:text-gray-100">
                &ldquo;Are you working?&rdquo; direct phone push
              </div>
              <div className="text-[10px] text-gray-500 dark:text-gray-400">
                Uses native Android AlarmManager for exact timing + GitHub cloud fallback
              </div>
            </div>
            <input
              type="checkbox"
              checked={pp.workCheckinEnabled}
              onChange={(e) => patchPhonePush({ workCheckinEnabled: e.target.checked })}
              className="h-4 w-4 accent-indigo-600 rounded"
            />
          </div>

          {pp.workCheckinEnabled && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-gray-500 dark:text-gray-400 mr-1">
                  Interval:
                </span>
                {INTERVAL_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => patchPhonePush({ workCheckinIntervalMinutes: mins })}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
                      pp.workCheckinIntervalMinutes === mins
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700"
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] text-gray-600 dark:text-gray-400 flex flex-col gap-0.5">
                  Active from (IST)
                  <input
                    type="time"
                    value={pp.workCheckinStartHHMM}
                    onChange={(e) => patchPhonePush({ workCheckinStartHHMM: e.target.value })}
                    className="rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1 text-[11px] text-gray-900 dark:text-gray-100"
                  />
                </label>
                <label className="text-[10px] text-gray-600 dark:text-gray-400 flex flex-col gap-0.5">
                  Active until (IST)
                  <input
                    type="time"
                    value={pp.workCheckinEndHHMM}
                    onChange={(e) => patchPhonePush({ workCheckinEndHHMM: e.target.value })}
                    className="rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1 text-[11px] text-gray-900 dark:text-gray-100"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Quiet hours & cooldown */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/40 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-[11px] font-semibold text-gray-900 dark:text-gray-100">
                Quiet hours (extra sleep guard)
              </span>
            </div>
            <input
              type="checkbox"
              checked={pp.quietHoursEnabled}
              onChange={(e) => patchPhonePush({ quietHoursEnabled: e.target.checked })}
              className="h-4 w-4 accent-indigo-600 rounded"
            />
          </div>

          {pp.quietHoursEnabled && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-gray-600 dark:text-gray-400 flex flex-col gap-0.5">
                Start quiet (IST)
                <input
                  type="time"
                  value={pp.quietHoursStartHHMM}
                  onChange={(e) => patchPhonePush({ quietHoursStartHHMM: e.target.value })}
                  className="rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1 text-[11px] text-gray-900 dark:text-gray-100"
                />
              </label>
              <label className="text-[10px] text-gray-600 dark:text-gray-400 flex flex-col gap-0.5">
                End quiet (IST)
                <input
                  type="time"
                  value={pp.quietHoursEndHHMM}
                  onChange={(e) => patchPhonePush({ quietHoursEndHHMM: e.target.value })}
                  className="rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1 text-[11px] text-gray-900 dark:text-gray-100"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] text-gray-500 dark:text-gray-400 mr-1">
              Cloud cooldown:
            </span>
            {COOLDOWN_OPTIONS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => patchPhonePush({ cooldownMinutes: mins })}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
                  pp.cooldownMinutes === mins
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700"
                }`}
              >
                {mins === 0 ? "Off" : `${mins}m`}
              </button>
            ))}
          </div>
        </div>

        {(pp.lastSentAt || pp.lastStatusMessage) && (
          <div className="text-[10px] text-gray-500 dark:text-gray-400 flex flex-wrap items-center justify-between gap-1 px-0.5">
            <span>{pp.lastStatusMessage || "Last cloud push sent"}</span>
            {pp.lastSentAt && (
              <span>{new Date(pp.lastSentAt).toLocaleString()}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
