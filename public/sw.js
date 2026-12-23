self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  const { body, tag, url } = event.data.json();
  event.waitUntil(Promise.allSettled([
    self.registration.showNotification("BizConnect", {
      body, tag, icon: "/connect-192.png", data: { url }
    }),
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(windows => {
      for (const client of windows) client.postMessage("inboxRefresh");
    })
  ]));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const match = windows.find(client => client.url === url.href);
    if (match) return match.focus();
    return self.clients.openWindow(url.href);
  })());
});
