const CACHE_NAME = "safetag-shell-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; }
    catch { payload = { title: "SafeTag", body: event.data?.text?.() || "새 알림이 있습니다." }; }

    await self.registration.showNotification(payload.title || "SafeTag", {
      body: payload.body || "새 알림이 있습니다.",
      icon: payload.icon || "/favicon.ico",
      badge: payload.badge || "/favicon.ico",
      tag: payload.tag || `safetag-${Date.now()}`,
      renotify: Boolean(payload.renotify),
      data: { url: payload.url || "/dashboard", ...(payload.data || {}) },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/dashboard";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    let target = new URL("/dashboard", self.location.origin).href;
    try {
      const parsedTarget = new URL(targetUrl, self.location.origin);
      if (parsedTarget.origin === self.location.origin) target = parsedTarget.href;
    } catch {
      // Keep the safe same-origin dashboard fallback for malformed URLs.
    }
    for (const client of windows) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client && client.url !== target) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
