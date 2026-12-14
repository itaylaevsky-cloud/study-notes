// Service worker: only notifications for now (the daily review reminder). Hand-written, no caching.
const VERSION = 2;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let msg = { title: "סיכומים", body: "", url: "/", tag: "study-notes" };
  try {
    msg = { ...msg, ...event.data.json() };
  } catch {
    if (event.data) msg.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(msg.title, {
      body: msg.body,
      icon: msg.icon || "/icons/icon-192.png",
      badge: msg.badge || msg.icon || "/icons/icon-192.png",
      tag: msg.tag,
      // The student app's streak alarm: an alarm-clock vibration that stays until tapped.
      vibrate: msg.vibrate,
      requireInteraction: !!msg.requireInteraction,
      renotify: !!msg.renotify,
      dir: "rtl",
      lang: "he",
      data: { url: msg.url, v: VERSION },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
