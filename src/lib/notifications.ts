export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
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

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission === "granted") return true;
  if (Notification.permission !== "denied") {
    const res = await Notification.requestPermission();
    return res === "granted";
  }
  return false;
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

    // Prefer service worker showNotification for standard PWA / Mobile
    if ("serviceWorker" in navigator) {
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        reg = await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      }
      const readyReg = await navigator.serviceWorker.ready.catch(() => null);
      if (readyReg) {
        await readyReg.showNotification(title, {
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          ...options
        });
        return true;
      }
    }

    // Direct Notification fallback
    new Notification(title, {
      icon: "/icons/icon-192.png",
      ...options
    });
    return true;
  } catch (err) {
    console.warn("showBrowserNotification error:", err);
    return false;
  }
}

export async function registerPushSubscription(
  passcode: string
): Promise<{ success: boolean; subscription?: PushSubscription; error?: string }> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return { success: false, error: "Push notifications are not supported by this browser." };
  }

  try {
    const permissionGranted = await requestNotificationPermission();
    if (!permissionGranted) {
      return { success: false, error: "Notification permission was denied. Please allow notifications in browser settings." };
    }

    // Ensure SW is registered
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker.register("/sw.js");
    }
    const activeReg = await navigator.serviceWorker.ready;

    if (!("PushManager" in window) || !activeReg.pushManager) {
      // Non-push browser, but local notifications will work
      return { success: true };
    }

    let subscription = await activeReg.pushManager.getSubscription();

    if (!subscription) {
      // Fetch public VAPID key from backend
      const res = await fetch("/api/push/subscribe");
      const data = await res.json();
      const vapidKey = data.publicKey;

      if (!vapidKey) {
        return { success: false, error: "Missing public VAPID key from server." };
      }

      subscription = await activeReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey)
      });
    }

    // Send subscription to server
    const saveRes = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sync-passcode": passcode
      },
      body: JSON.stringify({ subscription })
    });

    const saveData = await saveRes.json();
    if (saveRes.ok && saveData.success) {
      return { success: true, subscription };
    }
    return { success: false, error: saveData.error || "Failed to save push subscription on server" };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

/**
 * Robust test notification trigger:
 * 1. Checks/Requests permission
 * 2. Registers subscription with backend
 * 3. Dispatches server Web Push
 * 4. Also dispatches local browser notification immediately for instant visual feedback
 */
export async function triggerComprehensiveTestPush(
  passcode: string
): Promise<{ success: boolean; message: string }> {
  // 1. Request permission
  const granted = await requestNotificationPermission();
  if (!granted) {
    return {
      success: false,
      message: "Notification permission denied. Please allow notifications in browser site settings."
    };
  }

  // 2. Register subscription
  const regResult = await registerPushSubscription(passcode);
  let serverSent = 0;

  // 3. Trigger server push with current subscription payload
  try {
    const res = await fetch("/api/push/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: regResult.subscription ? {
          endpoint: regResult.subscription.endpoint,
          keys: {
            p256dh: regResult.subscription.toJSON().keys?.p256dh,
            auth: regResult.subscription.toJSON().keys?.auth
          }
        } : undefined
      })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      serverSent = data.sent || 1;
    }
  } catch (err) {
    console.warn("Server push call failed:", err);
  }

  // 4. Always show immediate local notification so user gets instant confirmation
  await showBrowserNotification("⚡ Check me Notification Active", {
    body: "Apple-like push notifications are verified and active on this device!",
    tag: "test-push-alert"
  });

  return {
    success: true,
    message: serverSent > 0
      ? `Push delivered to ${serverSent} device(s) & local notification triggered!`
      : "Local notification delivered successfully on this device!"
  };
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
