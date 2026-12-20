"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { StudyState } from "@/types/tracker";
import { mergeAlarmPreferences } from "@/lib/alarmDefaults";
import {
  loadSavedState,
  saveStateLocally,
  syncStateToBackend,
  fetchStateFromBackend
} from "@/lib/storage";
import {
  registerPushSubscription,
  getPushSupportInfo,
  prefetchServerVapidKey,
  syncPasscodeToServiceWorker,
  registerPeriodicBackgroundSync
} from "@/lib/notifications";

function mergeCloudAndLocalState(
  local: StudyState,
  remote: StudyState,
  remoteUpdatedAt?: string
): StudyState {
  const localSyncTs = local.lastSyncedAt ? Date.parse(local.lastSyncedAt) : 0;
  const remoteSyncTs = remoteUpdatedAt
    ? Date.parse(remoteUpdatedAt)
    : remote.lastSyncedAt
    ? Date.parse(remote.lastSyncedAt)
    : 0;

  const isRemoteNewer = remoteSyncTs > localSyncTs;

  // Merge dailyRecords per date using updatedAt so newer logs/tasks from either device win
  const mergedRecords: StudyState["dailyRecords"] = { ...(local.dailyRecords || {}) };
  for (const [dateKey, remoteRec] of Object.entries(remote.dailyRecords || {})) {
    const localRec = mergedRecords[dateKey];
    if (!localRec) {
      mergedRecords[dateKey] = remoteRec;
      continue;
    }
    const localTs = localRec.updatedAt ? Date.parse(localRec.updatedAt) : 0;
    const remoteTs = remoteRec.updatedAt ? Date.parse(remoteRec.updatedAt) : 0;
    if (remoteTs > localTs) {
      mergedRecords[dateKey] = remoteRec;
    }
  }

  return {
    ...local,
    ...(isRemoteNewer
      ? {
          settings: {
            ...local.settings,
            ...remote.settings,
            alarmPreferences: mergeAlarmPreferences(
              remote.settings?.alarmPreferences || local.settings?.alarmPreferences
            )
          },
          activeSleep: remote.activeSleep !== undefined ? remote.activeSleep : local.activeSleep,
          ...(remote.automation ? { automation: remote.automation } : local.automation ? { automation: local.automation } : {})
        }
      : {
          ...(local.automation ? { automation: local.automation } : remote.automation ? { automation: remote.automation } : {})
        }),
    dailyRecords: mergedRecords,
    pushSubscriptions: remote.pushSubscriptions || local.pushSubscriptions,
    lastSyncedAt: remoteUpdatedAt || remote.lastSyncedAt || local.lastSyncedAt
  };
}

export function useStudySync() {
  const [state, setState] = useState<StudyState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingPushStateRef = useRef<StudyState | null>(null);
  const latestStateRef = useRef<StudyState | null>(null);
  const isPullingRef = useRef(false);

  latestStateRef.current = state;

  const pullAndMergeFromCloud = useCallback(async (passcodeOverride?: string) => {
    const current = latestStateRef.current;
    const passcode = passcodeOverride || current?.settings?.syncPasscode;
    if (!passcode || isPullingRef.current || pendingPushStateRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    isPullingRef.current = true;
    try {
      const res = await fetchStateFromBackend(passcode);
      if (res.success && res.state && latestStateRef.current) {
        const merged = mergeCloudAndLocalState(
          latestStateRef.current,
          res.state,
          res.updatedAt
        );
        const prevStr = JSON.stringify(latestStateRef.current);
        const nextStr = JSON.stringify(merged);
        if (prevStr !== nextStr) {
          setState(merged);
          saveStateLocally(merged);
        }
      }
    } catch {
      // ignore transient network errors
    } finally {
      isPullingRef.current = false;
    }
  }, []);

  useEffect(() => {
    const loaded = loadSavedState();
    setState(loaded);
    latestStateRef.current = loaded;

    const theme = loaded.settings?.theme || "light";
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else if (theme === "light") {
      root.classList.remove("dark");
    } else {
      root.classList.toggle("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
    }

    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => {
      setIsOnline(true);
      pullAndMergeFromCloud();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          reg.update().catch(() => {});
          syncPasscodeToServiceWorker(loaded.settings?.syncPasscode || "TRACKER-2026");
          if (Notification.permission === "granted") {
            registerPeriodicBackgroundSync(reg).catch(() => {});
          }
        })
        .catch((err) => console.warn("SW registration error:", err));
    }

    if (typeof window !== "undefined") {
      prefetchServerVapidKey().catch(() => {});
      const support = getPushSupportInfo();
      if (support.permission === "granted") {
        registerPushSubscription(loaded.settings?.syncPasscode || "TRACKER-2026").catch(() => {});
      }
    }

    // Auto-pull latest cloud state on startup
    pullAndMergeFromCloud(loaded.settings?.syncPasscode);

    // Auto-pull on tab focus / visibility return, and flush pending push when hiding tab
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        pullAndMergeFromCloud();
      } else if (document.visibilityState === "hidden" && pendingPushStateRef.current) {
        const toFlush = pendingPushStateRef.current;
        pendingPushStateRef.current = null;
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
        syncStateToBackend(toFlush, toFlush.settings.syncPasscode, true).catch(() => {});
      }
    };

    const handleFocus = () => {
      pullAndMergeFromCloud();
    };

    const handlePageHide = () => {
      if (pendingPushStateRef.current) {
        const toFlush = pendingPushStateRef.current;
        pendingPushStateRef.current = null;
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
        syncStateToBackend(toFlush, toFlush.settings.syncPasscode, true).catch(() => {});
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pagehide", handlePageHide);

    // Periodic 20s cloud sync while tab is visible
    const pollInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        pullAndMergeFromCloud();
      }
    }, 20000);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [pullAndMergeFromCloud]);

  const persistState = useCallback(
    (newState: StudyState, immediateCloudSync = false) => {
      setState(newState);
      latestStateRef.current = newState;
      saveStateLocally(newState);

      if (newState.settings?.syncPasscode) {
        pendingPushStateRef.current = newState;
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
        const delay = immediateCloudSync ? 0 : 800;
        syncTimeoutRef.current = setTimeout(async () => {
          const stateToPush = pendingPushStateRef.current;
          pendingPushStateRef.current = null;
          if (!stateToPush) return;

          setIsSyncing(true);
          const res = await syncStateToBackend(stateToPush, stateToPush.settings.syncPasscode);
          if (res.success && res.updatedAt && latestStateRef.current) {
            const stamped: StudyState = {
              ...latestStateRef.current,
              lastSyncedAt: res.updatedAt
            };
            setState(stamped);
            latestStateRef.current = stamped;
            saveStateLocally(stamped);
          }
          setIsSyncing(false);
        }, delay);
      }
    },
    []
  );

  const handleManualSync = useCallback(async () => {
    if (!state) return;
    setIsSyncing(true);
    pendingPushStateRef.current = null;
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    const res = await syncStateToBackend(state, state.settings.syncPasscode);
    if (res.success && res.updatedAt) {
      const stamped: StudyState = { ...state, lastSyncedAt: res.updatedAt };
      setState(stamped);
      latestStateRef.current = stamped;
      saveStateLocally(stamped);
    }
    setIsSyncing(false);
  }, [state]);

  const handlePullSync = useCallback(
    async (passcode: string) => {
      setIsSyncing(true);
      const res = await fetchStateFromBackend(passcode);
      setIsSyncing(false);
      if (res.success && res.state) {
        const merged = latestStateRef.current
          ? mergeCloudAndLocalState(latestStateRef.current, res.state, res.updatedAt)
          : res.state;
        persistState(merged, false);
        return true;
      }
      return false;
    },
    [persistState]
  );

  return {
    state,
    isSyncing,
    isOnline,
    persistState,
    handleManualSync,
    handlePullSync
  };
}
