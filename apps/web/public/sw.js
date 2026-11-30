// Calendy's notifications (issue #13). This only shows Alerts and handles their buttons; it
// doesn't make Calendy an installable app (D-075).

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Calendy", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Calendy", {
      body: data.body || "",
      tag: data.tag,
      icon: "/apple-icon.png",
      data,
      actions: [
        { action: "done", title: "Done" },
        { action: "snooze", title: "Snooze 1 hour" },
      ],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  if (event.action === "done" || event.action === "snooze") {
    event.waitUntil(
      fetch("/api/alerts/act", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: event.action, reminderId: data.reminderId, occurrence: data.occurrence, time: data.time }),
      }),
    );
    return;
  }
  const url = data.url || "/today";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
