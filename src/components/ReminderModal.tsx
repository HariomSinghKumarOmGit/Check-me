"use client";

import React, { useState, useEffect } from "react";
import { X, Bell, Volume2, CheckCircle2, Play, AlertCircle } from "lucide-react";
import { StudyState, DailyTrackingRecord } from "@/types/tracker";
import {
  getPendingItemsDescription,
  requestNotificationPermission,
  triggerBrowserNotification,
  playReminderChime
} from "@/lib/notifications";

interface ReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: StudyState;
  record: DailyTrackingRecord;
  onUpdateState: (updates: Partial<StudyState>) => void;
}

export const ReminderModal: React.FC<ReminderModalProps> = ({
  isOpen,
  onClose,
  state,
  record,
  onUpdateState
}) => {
  const [hasPermission, setHasPermission] = useState<boolean>(false);
  const [testSent, setTestSent] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setHasPermission(Notification.permission === "granted");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const pendingData = getPendingItemsDescription(record, state);

  const handleEnablePermission = async () => {
    const granted = await requestNotificationPermission();
    setHasPermission(granted);
    if (granted) {
      triggerBrowserNotification("Notifications Active!", "You will receive reminders every 4 hours for pending tasks.", state.soundEnabled);
    }
  };

  const handleTestNotification = () => {
    triggerBrowserNotification(pendingData.title, pendingData.body, state.soundEnabled);
    setTestSent(true);
    setTimeout(() => setTestSent(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="clean-card rounded-xl w-full max-w-md p-5 shadow-2xl relative max-h-[90vh] overflow-y-auto space-y-4">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            4-Hour Reminder Ticker
          </h3>
          <p className="text-xs text-zinc-500 font-sans">
            Periodic alerts with dynamic pending tasks list even while resting.
          </p>
        </div>

        {/* Permission */}
        <div className="clean-subtle p-3 rounded-lg border clean-border flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${hasPermission ? "bg-emerald-500" : "bg-amber-500"}`} />
            <span className="text-zinc-800 dark:text-zinc-200 font-medium">
              Browser Alerts: {hasPermission ? "Active" : "Permission Needed"}
            </span>
          </div>

          {!hasPermission ? (
            <button
              onClick={handleEnablePermission}
              className="px-2.5 py-1 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-[11px] font-mono font-semibold"
            >
              Enable
            </button>
          ) : (
            <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">
              ✓ Ready
            </span>
          )}
        </div>

        {/* Current Pending Payload Preview */}
        <div className="clean-subtle p-3.5 rounded-lg border clean-border space-y-2">
          <div className="flex justify-between items-center text-[10px] font-mono text-zinc-400">
            <span>LIVE REMINDER PAYLOAD</span>
            <span>{pendingData.items.length} items left</span>
          </div>
          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{pendingData.title}</p>
          <ul className="space-y-1">
            {pendingData.items.map((item, idx) => (
              <li key={idx} className="text-xs text-zinc-600 dark:text-zinc-400 flex items-start gap-1.5 font-mono">
                <span>&bull;</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Settings */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between p-2.5 clean-subtle rounded-lg border clean-border">
            <div>
              <span className="font-semibold text-zinc-800 dark:text-zinc-200 block">Reminder Interval</span>
              <span className="text-[10px] text-zinc-500">Scheduled background ticks</span>
            </div>
            <select
              value={state.reminderIntervalHours}
              onChange={(e) => onUpdateState({ reminderIntervalHours: Number(e.target.value) })}
              className="clean-card border clean-border rounded px-2 py-1 text-xs font-mono text-zinc-800 dark:text-zinc-200"
            >
              <option value={2}>2 Hours</option>
              <option value={3}>3 Hours</option>
              <option value={4}>4 Hours (Standard)</option>
              <option value={6}>6 Hours</option>
            </select>
          </div>

          <div className="flex items-center justify-between p-2.5 clean-subtle rounded-lg border clean-border">
            <div>
              <span className="font-semibold text-zinc-800 dark:text-zinc-200 block">Wake-up Audio Chime</span>
              <span className="text-[10px] text-zinc-500">Play chime with notification</span>
            </div>
            <button
              onClick={() => onUpdateState({ soundEnabled: !state.soundEnabled })}
              className={`p-1.5 rounded transition ${
                state.soundEnabled ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-bold" : "clean-card text-zinc-400"
              }`}
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2 flex gap-2 font-mono text-xs">
          <button
            onClick={handleTestNotification}
            className="flex-1 py-2 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-bold text-center"
          >
            {testSent ? "Test Alert Fired!" : "Test 4h Reminder Now"}
          </button>
          <button
            onClick={() => playReminderChime()}
            className="px-3 py-2 clean-card border clean-border rounded text-zinc-700 dark:text-zinc-300"
          >
            Chime
          </button>
        </div>
      </div>
    </div>
  );
};
