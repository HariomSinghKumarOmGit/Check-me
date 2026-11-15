// Service Worker for Background 4-Hour Reminder Ticker & Push Notifications
const CACHE_NAME = "study-tracker-cache-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Periodic or background message handler
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SCHEDULE_REMINDER") {
    const { title, body, delayMs } = event.data;
    setTimeout(() => {
      self.registration.showNotification(title || "4-Hour Study Reminder", {
        body: body || "Check your pending studies, sitting focus, and water goals!",
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        tag: "study-interval-reminder",
        renotify: true
      });
    }, delayMs || 14400000); // 4 hours in ms
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow("/");
      }
    })
  );
});
