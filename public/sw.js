self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("push", (event) => {
  const { body, tag, url, testId, sample } = event.data.json();
  event.waitUntil(
    (async () => {
      let shown = false;
      try {
        let muted = false;
        if (!testId) {
          try {
            const cache = await caches.open("bizconnect-alerts-v1");
            const prefs = await (await cache.match("/.bizconnect/alerts"))?.json();
            muted = (prefs?.mode === "quiet" && prefs.until > Date.now()) ||
              (prefs?.mode === "invites" && !/^(instant|invitation)-/.test(tag));
          } catch { /* Use system defaults when storage is unavailable. */ }
        }
        await self.registration.showNotification("BizConnect", {
          body,
          tag,
          // Alert again when an urgent update replaces an unread notification.
          renotify: !muted && /^(message|instant|invitation|test)-/.test(tag || ""),
          ...(muted ? { silent: true } : {}),
          icon: "/connect-192.png",
          badge: "/bc-notification.png",
          data: { url },
        });
        shown = true;
      } finally {
        if (testId && sample) {
          await fetch("/api/push/test", {
            method: "POST",
            credentials: "omit",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "receipt", testId, sample, shown }),
          }).catch(() => {});
        }
        const windows = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        for (const client of windows) client.postMessage("inboxRefresh");
      }
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const match = windows.find((client) => client.url === url.href);
      if (match) return match.focus();
      return self.clients.openWindow(url.href);
    })(),
  );
});
