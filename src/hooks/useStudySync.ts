"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { StudyState } from "@/types/tracker";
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

export function useStudySync() {
  const [state, setState] = useState<StudyState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const loaded = loadSavedState();
    setState(loaded);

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
    const onOnline = () => setIsOnline(true);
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

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const persistState = useCallback(
    (newState: StudyState, immediateCloudSync = false) => {
      setState(newState);
      saveStateLocally(newState);

      if (newState.settings?.syncPasscode) {
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
        const delay = immediateCloudSync ? 0 : 10000;
        syncTimeoutRef.current = setTimeout(async () => {
          setIsSyncing(true);
          await syncStateToBackend(newState, newState.settings.syncPasscode);
          setIsSyncing(false);
        }, delay);
      }
    },
    []
  );

  const handleManualSync = useCallback(async () => {
    if (!state) return;
    setIsSyncing(true);
    await syncStateToBackend(state, state.settings.syncPasscode);
    setIsSyncing(false);
  }, [state]);

  const handlePullSync = useCallback(
    async (passcode: string) => {
      setIsSyncing(true);
      const res = await fetchStateFromBackend(passcode);
      setIsSyncing(false);
      if (res.success && res.state) {
        persistState(res.state, false);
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
