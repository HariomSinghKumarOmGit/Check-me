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

export async function registerPushSubscription(passcode: string): Promise<{ success: boolean; error?: string }> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { success: false, error: "Push notifications are not supported by this browser. (On iOS, add this app to Home Screen first)." };
  }

  try {
    const permissionGranted = await requestNotificationPermission();
    if (!permissionGranted) {
      return { success: false, error: "Notification permission was not granted." };
    }

    const reg = await navigator.serviceWorker.ready;
    let subscription = await reg.pushManager.getSubscription();

    if (!subscription) {
      // Fetch public VAPID key from backend
      const res = await fetch("/api/push/subscribe");
      const data = await res.json();
      const vapidKey = data.publicKey;

      if (!vapidKey) {
        return { success: false, error: "Missing public VAPID key from server." };
      }

      subscription = await reg.pushManager.subscribe({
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
      return { success: true };
    }
    return { success: false, error: saveData.error || "Failed to save push subscription on server" };
  } catch (err) {
    return { success: false, error: String(err) };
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
