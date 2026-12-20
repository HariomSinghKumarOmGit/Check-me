// Service Worker for Check me PWA & Mobile Web Push
const CACHE_NAME = "check-me-pwa-v7";
const CONFIG_CACHE = "check-me-sw-config";

const ASSETS_TO_CACHE = [
  "/",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== CONFIG_CACHE) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

async function saveSwConfig(config) {
  try {
    const cache = await caches.open(CONFIG_CACHE);
    await cache.put("/__sw_config__", new Response(JSON.stringify(config), {
      headers: { "Content-Type": "application/json" }
    }));
  } catch {
    // ignore
  }
}

async function getSwConfig() {
  try {
    const cache = await caches.open(CONFIG_CACHE);
    const res = await cache.match("/__sw_config__");
    if (res) {
      return await res.json();
    }
  } catch {
    // ignore
  }
  return { passcode: "TRACKER-2026" };
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SET_PASSCODE" && event.data.passcode) {
    event.waitUntil(saveSwConfig({ passcode: event.data.passcode }));
  } else if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Fetch event: network first, fallback to cache for offline support
self.addEventListener("fetch", (event) => {
  // Only cache GET requests
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Only intercept same-origin http/https requests (ignores chrome-extension://, etc.)
  if (url.origin !== self.location.origin) return;

  // Don't intercept API calls or Next.js build chunks
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clone).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});

// Web Push event listener with mobile sanitization
self.addEventListener("push", (event) => {
  let data = {
    title: "Check me Reminder",
    body: "Check your pending goals today",
    url: "/"
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = {
        title: "Check me Reminder",
        body: event.data.text(),
        url: "/"
      };
    }
  }

  // Use absolute URLs for icons on mobile to prevent resolution failures
  const origin = self.location.origin;
  const iconUrl = new URL(data.icon || "/icons/icon-192.png", origin).href;
  const badgeUrl = new URL(data.badge || "/icons/icon-192.png", origin).href;

  const options = {
    body: data.body || "",
    icon: iconUrl,
    badge: badgeUrl,
    data: {
      url: data.url || "/",
      alarmSlot: data.alarmSlot || null,
      alarmKind: data.alarmKind || null,
      uploadKind: data.uploadKind || null,
      ruleId: data.ruleId || null
    },
    // Generate unique or timestamped tag so subsequent alerts are not swallowed on mobile
    tag: data.tag || `check-me-${Date.now()}`,
    renotify: true,
    requireInteraction: Boolean(data.requireInteraction ?? data.isAlarm),
    silent: false,
    actions: Array.isArray(data.actions) && data.actions.length > 0
      ? data.actions
      : [{ action: "open", title: "Open Check me" }]
  };

  // Only attach vibrate on platforms where supported (iOS WebKit throws/ignores)
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    options.vibrate =
      data.alarmKind === "automation_error"
        ? [350, 80, 350, 80, 450]
        : data.alarmKind === "upload_log"
        ? [180, 100, 180]
        : data.isAlarm
        ? [300, 120, 300, 120, 400]
        : [150, 80, 150];
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "Check me", options)
  );
});

// Periodic Background Sync (runs in background on Android / Chromium when installed as PWA)
self.addEventListener("periodicsync", (event) => {
  if (event.tag === "check-me-reminders") {
    event.waitUntil(
      (async () => {
        const config = await getSwConfig();
        const passcode = config?.passcode || "TRACKER-2026";
        await fetch("/api/reminders/trigger?slot=auto", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-sync-passcode": passcode
          },
          body: JSON.stringify({ slot: "auto", force: false })
        });
      })().catch(() => {})
    );
  }
});

// Automatically re-subscribe if Chrome/browser rotates or expires push subscription in background
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        let applicationServerKey = event.oldSubscription?.options?.applicationServerKey;
        if (!applicationServerKey) {
          const keyRes = await fetch("/api/push/subscribe");
          const keyData = await keyRes.json();
          if (keyData?.publicKey) {
            const cleanKey = keyData.publicKey.trim();
            const padding = "=".repeat((4 - (cleanKey.length % 4)) % 4);
            const base64 = (cleanKey + padding).replace(/-/g, "+").replace(/_/g, "/");
            const rawData = atob(base64);
            const outputArray = new Uint8Array(rawData.length);
            for (let i = 0; i < rawData.length; ++i) {
              outputArray[i] = rawData.charCodeAt(i);
            }
            applicationServerKey = outputArray;
          }
        }
        const newSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey
        });
        const subJson = newSub.toJSON ? newSub.toJSON() : {};
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subscription: {
              endpoint: newSub.endpoint,
              expirationTime: newSub.expirationTime || null,
              keys: subJson.keys || {}
            }
          })
        });
      } catch {
        // Ignore if user revoked permission
      }
    })()
  );
});

// Notification click event
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const baseUrl = event.notification.data?.url || "/";
  const alarmSlot = event.notification.data?.alarmSlot;
  const alarmKind = event.notification.data?.alarmKind;
  const uploadKind = event.notification.data?.uploadKind;
  const ruleId = event.notification.data?.ruleId;
  const action = event.action || "open";

  let targetUrl = baseUrl;
  const qs = new URLSearchParams();
  if (alarmSlot) qs.set("alarm", alarmSlot);
  if (alarmKind) qs.set("kind", alarmKind);
  if (uploadKind) qs.set("uploadKind", uploadKind);
  if (ruleId) qs.set("ruleId", ruleId);
  if (action && (alarmSlot || alarmKind)) qs.set("action", action);

  const queryStr = qs.toString();
  if (queryStr) {
    const sep = baseUrl.includes("?") ? "&" : "?";
    targetUrl = `${baseUrl}${sep}${queryStr}`;
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          if ("navigate" in client && (targetUrl !== "/" || alarmSlot || alarmKind)) {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
