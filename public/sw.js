// Service Worker for Check me PWA & Mobile Web Push
const CACHE_NAME = "check-me-pwa-v3";

const ASSETS_TO_CACHE = [
  "/",
  "/manifest.json",
  "/favicon.ico",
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
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event: network first, fallback to cache for offline support
self.addEventListener("fetch", (event) => {
  // Only cache GET requests
  if (event.request.method !== "GET") return;

  // Don't intercept API calls
  if (event.request.url.includes("/api/")) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clone);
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
      url: data.url || "/"
    },
    // Generate unique or timestamped tag so subsequent alerts are not swallowed on mobile
    tag: data.tag || `check-me-${Date.now()}`,
    renotify: true,
    requireInteraction: false,
    silent: false
  };

  // Only attach vibrate on platforms where supported (iOS WebKit throws/ignores)
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    options.vibrate = [150, 80, 150];
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "Check me", options)
  );
});

// Periodic Background Sync (runs in background on Android / Chromium when installed as PWA)
self.addEventListener("periodicsync", (event) => {
  if (event.tag === "check-me-reminders") {
    event.waitUntil(
      fetch("/api/reminders/trigger?slot=auto").catch(() => {})
    );
  }
});

// Notification click event
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          if ("navigate" in client && targetUrl !== "/") {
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
