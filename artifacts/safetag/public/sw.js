self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function getSafeSameOriginUrl(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return new URL("/dashboard", self.location.origin).href;
  }

  try {
    const parsed = new URL(value, self.location.origin);
    if (parsed.origin !== self.location.origin) {
      return new URL("/dashboard", self.location.origin).href;
    }
    return parsed.href;
  } catch {
    return new URL("/dashboard", self.location.origin).href;
  }
}

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let payload = {};
    try {
      payload = event.data ? event.data.json() : {};
    } catch {
      payload = {
        title: "SafeTag",
        body: event.data?.text?.() || "새 알림이 있습니다.",
      };
    }

    const requestedUrl = payload.url || "/dashboard";
    await self.registration.showNotification(payload.title || "SafeTag", {
      body: payload.body || "새 알림이 있습니다.",
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      tag: typeof payload.tag === "string" ? payload.tag.slice(0, 200) : "safetag-notification",
      renotify: Boolean(payload.renotify),
      data: { url: getSafeSameOriginUrl(requestedUrl) },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = getSafeSameOriginUrl(event.notification.data?.url || "/dashboard");

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        if ("navigate" in client && client.url !== target) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
