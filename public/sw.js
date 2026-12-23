// Comeback Queen service worker: shows notifications (habit reminders, messages from Andrea) and opens the app when tapped.
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data && event.data.text() }; }
  // The number on the app icon (where the phone supports it).
  if (typeof d.badge === "number" && self.navigator.setAppBadge) self.navigator.setAppBadge(d.badge).catch(() => {});
  event.waitUntil(self.registration.showNotification(d.title || "Comeback Queen", {
    body: d.body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: d.url || "/habits" },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/habits";
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if ("focus" in c) { c.navigate(url); return c.focus(); }
    return clients.openWindow(url);
  }));
});
