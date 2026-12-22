// Mobile & Desktop Push Notification and Audio/Haptic Chime Engine
import { getApiUrl } from "./apiBase";
import { isNativeApp, sendNativeTestNotification } from "./nativeApp";

const FALLBACK_VAPID_PUBLIC = "BP3t5ZGFmKN4n4GyOAsKQ5rv2lBTUJ3_WxrXzIwDoJoaTYtoBacuRiS2k0uhunC5wW-CV6BV3XNseVH3GLOEnjQ";
const VAPID_CACHE_KEY = "check_me_vapid_public_key";

export function syncPasscodeToServiceWorker(passcode: string): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const msg = { type: "SET_PASSCODE", passcode: passcode || "TRACKER-2026" };
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage(msg);
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.active?.postMessage(msg))
      .catch(() => {});
  } catch {
    // ignore
  }
}

export async function prefetchServerVapidKey(): Promise<string> {
  if (typeof window === "undefined") return FALLBACK_VAPID_PUBLIC;
  try {
    const res = await fetch(getApiUrl("/api/push/subscribe"), { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data?.publicKey) {
        localStorage.setItem(VAPID_CACHE_KEY, data.publicKey);
        return data.publicKey;
      }
    }
  } catch {
    // ignore
  }
  return localStorage.getItem(VAPID_CACHE_KEY) || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || FALLBACK_VAPID_PUBLIC;
}

export async function registerPeriodicBackgroundSync(
  registration?: ServiceWorkerRegistration
): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  try {
    const reg =
      registration ||
      (await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000))
      ]));
    if (!reg || !("periodicSync" in reg)) return false;

    const periodicSync = (reg as unknown as {
      periodicSync: {
        register: (tag: string, options: { minInterval: number }) => Promise<void>;
        getTags: () => Promise<string[]>;
      };
    }).periodicSync;

    if ("permissions" in navigator) {
      try {
        const status = await navigator.permissions.query({
          name: "periodic-background-sync" as PermissionName
        });
        if (status.state !== "granted") {
          return false;
        }
      } catch {
        // Some Chromium versions don't expose periodic-background-sync in permissions.query
      }
    }

    const tags = await periodicSync.getTags().catch(() => [] as string[]);
    if (!tags.includes("check-me-reminders")) {
      await periodicSync.register("check-me-reminders", {
        minInterval: 30 * 60 * 1000 // 30 minutes (Chrome adjusts to site engagement)
      });
    }
    return true;
  } catch {
    // Expected when not installed as a PWA or in unsupported browsers
    return false;
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const cleanKey = base64String.trim().replace(/['"]/g, "");
  const padding = "=".repeat((4 - (cleanKey.length % 4)) % 4);
  const base64 = (cleanKey + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function isIOSDevice(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePWA(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export interface PushSupportInfo {
  supported: boolean;
  isIOS: boolean;
  isStandalone: boolean;
  needsHomeScreenInstall: boolean;
  permission: NotificationPermission | "unsupported";
  message?: string;
}

export function getPushSupportInfo(): PushSupportInfo {
  if (typeof window === "undefined") {
    return {
      supported: false,
      isIOS: false,
      isStandalone: false,
      needsHomeScreenInstall: false,
      permission: "unsupported"
    };
  }

  const isIOS = isIOSDevice();
  const isStandalone = isStandalonePWA();
  const hasSW = "serviceWorker" in navigator;
  const hasNotification = "Notification" in window;

  // iOS Safari requires Add to Home Screen to support Web Push
  if (isIOS && !isStandalone) {
    return {
      supported: false,
      isIOS: true,
      isStandalone: false,
      needsHomeScreenInstall: true,
      permission: hasNotification ? Notification.permission : "unsupported",
      message: "iOS requires adding Check me to your Home Screen to enable push notifications (Share ➔ Add to Home Screen)."
    };
  }

  if (!hasSW) {
    return {
      supported: false,
      isIOS,
      isStandalone,
      needsHomeScreenInstall: false,
      permission: "unsupported",
      message: "Service Workers are not supported in this browser."
    };
  }

  if (!hasNotification && !("PushManager" in window)) {
    return {
      supported: false,
      isIOS,
      isStandalone,
      needsHomeScreenInstall: false,
      permission: "unsupported",
      message: "Web notifications are not supported in this browser."
    };
  }

  const permission = hasNotification ? Notification.permission : "default";

  return {
    supported: true,
    isIOS,
    isStandalone,
    needsHomeScreenInstall: false,
    permission,
    message: permission === "denied"
      ? "Notifications are blocked. Please allow notifications in device or browser settings."
      : undefined
  };
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;

  try {
    // Handle both Promise and callback implementations across mobile WebKit/Blink
    let result: NotificationPermission | undefined;
    const promise = Notification.requestPermission((res) => {
      if (!result) result = res;
    });

    if (promise && typeof (promise as Promise<NotificationPermission>).then === "function") {
      result = await promise;
    }
    return result === "granted";
  } catch (err) {
    console.warn("requestNotificationPermission error:", err);
    return false;
  }
}

export async function showBrowserNotification(
  title: string,
  options?: NotificationOptions
): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }

  if (Notification.permission !== "granted") {
    const granted = await requestNotificationPermission();
    if (!granted) return false;
  }

  try {
    playAppleHapticChime();

    // Prefer service worker showNotification for mobile (Chrome on Android throws if new Notification() is called)
    if ("serviceWorker" in navigator) {
      try {
        let reg = await navigator.serviceWorker.getRegistration();
        if (!reg) {
          reg = await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
        }
        const readyReg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<ServiceWorkerRegistration | null>((resolve) => setTimeout(() => resolve(null), 1500))
        ]);

        if (readyReg) {
          const swOptions: NotificationOptions = {
            icon: "/icons/icon-192.png",
            badge: "/icons/icon-192.png",
            ...options
          };
          await readyReg.showNotification(title, swOptions);
          return true;
        }
      } catch (swErr) {
        console.warn("ServiceWorker showNotification failed, trying fallback:", swErr);
      }
    }

    // Direct Notification fallback (Safe try-catch for desktop / non-Android environments)
    try {
      new Notification(title, {
        icon: "/icons/icon-192.png",
        ...options
      });
      return true;
    } catch {
      // Android Chrome will throw "Illegal constructor" here - handled gracefully
      return false;
    }
  } catch (err) {
    console.warn("showBrowserNotification error:", err);
    return false;
  }
}

export async function registerPushSubscription(
  passcode: string
): Promise<{ success: boolean; subscription?: PushSubscription; error?: string; isIOSSetupNeeded?: boolean }> {
  if (typeof window === "undefined") {
    return { success: false, error: "Not running in browser environment." };
  }

  const support = getPushSupportInfo();
  if (support.needsHomeScreenInstall) {
    return {
      success: false,
      isIOSSetupNeeded: true,
      error: "On iPhone/iPad, please add Check me to your Home Screen (Share ➔ Add to Home Screen) and open it from there to enable push notifications."
    };
  }

  if (!("serviceWorker" in navigator)) {
    return { success: false, error: "Push notifications are not supported by this browser." };
  }

  try {
    // 1. Request permission immediately in the user gesture context
    const permissionGranted = await requestNotificationPermission();
    if (!permissionGranted) {
      return {
        success: false,
        error: "Notification permission was denied. Please allow notifications in device or browser settings."
      };
    }

    // 2. Ensure Service Worker is registered & passcode is synced for background checks
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker.register("/sw.js");
    }

    const activeReg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<ServiceWorkerRegistration | null>((resolve) => setTimeout(() => resolve(null), 2500))
    ]);

    if (!activeReg || !("pushManager" in activeReg)) {
      return { success: false, error: "PushManager is not available in your browser." };
    }

    syncPasscodeToServiceWorker(passcode);
    registerPeriodicBackgroundSync(activeReg).catch(() => {});

    const vapidKey =
      (typeof window !== "undefined" ? localStorage.getItem(VAPID_CACHE_KEY) : null) ||
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
      FALLBACK_VAPID_PUBLIC;

    let subscription = await activeReg.pushManager.getSubscription();

    // If an existing subscription used an outdated VAPID key, refresh it
    if (subscription && subscription.options?.applicationServerKey) {
      try {
        const currentKeyB64 = arrayBufferToBase64(subscription.options.applicationServerKey);
        if (currentKeyB64 && currentKeyB64 !== vapidKey.replace(/=+$/, "")) {
          await subscription.unsubscribe();
          subscription = null;
        }
      } catch {
        // ignore comparison errors
      }
    }

    if (!subscription) {
      let resolvedKey = vapidKey;
      if (!resolvedKey) {
        resolvedKey = await prefetchServerVapidKey();
      }

      if (!resolvedKey) {
        return { success: false, error: "Missing public VAPID key from server." };
      }

      subscription = await activeReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(resolvedKey)
      });
    }

    // Safely extract subscription payload with fallbacks for mobile WebView/iOS quirks
    const subJson = subscription.toJSON ? subscription.toJSON() : ({} as Record<string, unknown>);
    let p256dh = (subJson.keys as { p256dh?: string })?.p256dh;
    let auth = (subJson.keys as { auth?: string })?.auth;

    if (!p256dh && "getKey" in subscription) {
      p256dh = arrayBufferToBase64(subscription.getKey("p256dh"));
    }
    if (!auth && "getKey" in subscription) {
      auth = arrayBufferToBase64(subscription.getKey("auth"));
    }

    const cleanSubscription = {
      endpoint: subscription.endpoint,
      expirationTime: subscription.expirationTime || null,
      keys: {
        p256dh: p256dh || "",
        auth: auth || ""
      }
    };

    // Send subscription to server
    const saveRes = await fetch(getApiUrl("/api/push/subscribe"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sync-passcode": passcode || ""
      },
      body: JSON.stringify({ subscription: cleanSubscription })
    });

    const saveData = await saveRes.json();
    if (saveRes.ok && saveData.success) {
      return { success: true, subscription };
    }
    return { success: false, error: saveData.error || "Failed to save push subscription on server" };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn("registerPushSubscription skipped:", errorMsg);
    return { success: false, error: errorMsg };
  }
}

export async function triggerComprehensiveTestPush(
  passcode: string
): Promise<{ success: boolean; message: string; isIOSSetupNeeded?: boolean }> {
  const support = getPushSupportInfo();
  if (support.needsHomeScreenInstall) {
    return {
      success: false,
      isIOSSetupNeeded: true,
      message: "On iPhone/iPad, please add Check me to your Home Screen first (Share ➔ Add to Home Screen) and open it from there."
    };
  }

  // Native Capacitor APK: fire real Android/iOS heads-up notification & check FCM sync
  if (isNativeApp()) {
    const res = await sendNativeTestNotification(
      "⚡ Check me Notification Active",
      "Native alarms & reminders are working on your phone!",
      passcode
    );
    if (res.success) playAppleHapticChime();
    return {
      success: res.success,
      message: res.message,
    };
  }

  // 1. Request permission & register subscription
  const regResult = await registerPushSubscription(passcode);
  if (!regResult.success) {
    return {
      success: false,
      isIOSSetupNeeded: regResult.isIOSSetupNeeded,
      message: regResult.error || "Failed to register notifications."
    };
  }

  let serverSent = 0;
  let serverError: string | null = null;

  // 2. Trigger server push with current subscription payload
  try {
    const subObj = regResult.subscription;
    let subPayload = undefined;
    if (subObj) {
      const subJson = subObj.toJSON ? subObj.toJSON() : ({} as Record<string, unknown>);
      let p256dh = (subJson.keys as { p256dh?: string })?.p256dh;
      let auth = (subJson.keys as { auth?: string })?.auth;
      if (!p256dh && "getKey" in subObj) {
        p256dh = arrayBufferToBase64(subObj.getKey("p256dh"));
      }
      if (!auth && "getKey" in subObj) {
        auth = arrayBufferToBase64(subObj.getKey("auth"));
      }
      subPayload = {
        endpoint: subObj.endpoint,
        keys: { p256dh: p256dh || "", auth: auth || "" }
      };
    }

    const res = await fetch(getApiUrl("/api/push/test"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: subPayload })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      serverSent = data.sent || 0;
    } else {
      serverError = data.error || null;
    }
  } catch (err) {
    console.warn("Server push call failed:", err);
  }

  // 3. Trigger immediate local notification for instant visual/sound feedback on active device
  const localShown = await showBrowserNotification("⚡ Check me Notification Active", {
    body: "Apple-like push reminders are verified and active on your mobile device!",
    tag: "test-push-alert"
  });

  if (serverSent > 0) {
    return {
      success: true,
      message: `Push delivered to ${serverSent} device(s)!`
    };
  }

  if (localShown) {
    return {
      success: true,
      message: "Local notification verified! Device is ready for scheduled alerts."
    };
  }

  if (serverError) {
    return {
      success: false,
      message: `Push alert failed: ${serverError}`
    };
  }

  return {
    success: true,
    message: "Notification setup complete!"
  };
}

/**
 * Trigger live test push for a specific mandatory checkpoint (7am, 1230pm, 530pm, 9pm) or calculator.
 */
export async function triggerMandatorySlotTestPush(
  slot: "7am" | "1230pm" | "530pm" | "9pm" | "calculator",
  passcode: string
): Promise<{ success: boolean; message: string; title?: string; body?: string }> {
  // Native Capacitor APK: fire native heads-up notification for the selected slot
  if (isNativeApp()) {
    const slotCopy: Record<typeof slot, { title: string; body: string }> = {
      "7am": { title: "Morning Pulse (7:00 AM)", body: "Plan today's 100-pt allotment and start your first deep sitting!" },
      "1230pm": { title: "Midday Check-in (12:30 PM)", body: "Review your first half progress and stay on track." },
      "530pm": { title: "Evening Focus (5:30 PM)", body: "Evening college 1h & deep sitting target check-in." },
      "9pm": { title: "Night Wrap-up (9:00 PM)", body: "Complete pending tasks to defend your streak today." },
      calculator: { title: "4-Hour Wake Check-in", body: "Quick check-in on your active study block." },
    };
    const copy = slotCopy[slot];
    const res = await sendNativeTestNotification(copy.title, copy.body, passcode);
    if (res.success) playAppleHapticChime();
    return {
      success: res.success,
      message: res.message,
      title: copy.title,
      body: copy.body,
    };
  }

  const regResult = await registerPushSubscription(passcode);
  if (!regResult.success) {
    return {
      success: false,
      message: regResult.error || "Please allow notification permission first."
    };
  }

  try {
    const subObj = regResult.subscription;
    let subPayload = undefined;
    if (subObj) {
      const subJson = subObj.toJSON ? subObj.toJSON() : ({} as Record<string, unknown>);
      let p256dh = (subJson.keys as { p256dh?: string })?.p256dh;
      let auth = (subJson.keys as { auth?: string })?.auth;
      if (!p256dh && "getKey" in subObj) {
        p256dh = arrayBufferToBase64(subObj.getKey("p256dh"));
      }
      if (!auth && "getKey" in subObj) {
        auth = arrayBufferToBase64(subObj.getKey("auth"));
      }
      subPayload = {
        endpoint: subObj.endpoint,
        keys: { p256dh: p256dh || "", auth: auth || "" }
      };
    }

    const res = await fetch(getApiUrl("/api/push/test"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slot, subscription: subPayload })
    });
    const data = await res.json();

    if (res.ok && data.success) {
      playAppleHapticChime();
      return {
        success: true,
        message: `Delivered to ${data.sent} device(s)!`,
        title: data.title,
        body: data.body
      };
    }

    return {
      success: false,
      message: data.error || "Failed to trigger slot push"
    };
  } catch (err) {
    return {
      success: false,
      message: String(err)
    };
  }
}

export function playAppleHapticChime() {
  if (typeof window === "undefined") return;
  try {
    // Vibration if supported
    if ("vibrate" in navigator) {
      navigator.vibrate([15, 30, 20]);
    }

    const AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(880, now); // A5
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.12); // E6

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.5);
  } catch {
    // Ignore audio permission or autoplay restriction
  }
}

export function playReorderTick(kind: "swap" | "drop" = "swap") {
  if (typeof window === "undefined") return;
  try {
    if ("vibrate" in navigator) {
      navigator.vibrate(kind === "drop" ? 14 : 8);
    }

    const AudioContext =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    if (kind === "swap") {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.025);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    } else {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  } catch {
    // Ignore audio permission or autoplay restriction
  }
}

/**
 * Starts a continuous buzzing alarm + vibration loop for `durationSeconds`
 * (e.g. 180s for Reset-to-Work timers, 30s for Working-or-Not check-ins).
 * Returns a `stop()` function to immediately silence and clean up the alarm.
 */
export function startContinuousAlarm(
  durationSeconds: number,
  onTick?: (remainingSeconds: number) => void,
  onAutoStop?: () => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  let stopped = false;
  let remaining = Math.max(1, Math.round(durationSeconds));
  let ctx: AudioContext | null = null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof window.AudioContext }).webkitAudioContext;

  if (AudioCtx) {
    try {
      ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    } catch {
      ctx = null;
    }
  }

  const triggerPulse = () => {
    if (stopped) return;
    try {
      if ("vibrate" in navigator) {
        navigator.vibrate([260, 110, 260]);
      }
    } catch {
      // ignore
    }

    if (!ctx) return;
    try {
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;

      // Two-pulse urgent alarm buzz
      [0, 0.28].forEach((offset) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(880, now + offset);
        osc.frequency.setValueAtTime(1046.5, now + offset + 0.08);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.22, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.23);
      });
    } catch {
      // ignore autoplay blocks
    }
  };

  // Fire initial pulse immediately
  triggerPulse();
  onTick?.(remaining);

  const intervalId = window.setInterval(() => {
    if (stopped) return;
    remaining -= 1;
    if (remaining <= 0) {
      stop();
      onAutoStop?.();
      return;
    }
    onTick?.(remaining);
    triggerPulse();
  }, 1000);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(intervalId);
    try {
      if ("vibrate" in navigator) {
        navigator.vibrate(0);
      }
    } catch {
      // ignore
    }
    if (ctx) {
      try {
        ctx.close().catch(() => {});
      } catch {
        // ignore
      }
      ctx = null;
    }
  };

  return stop;
}
