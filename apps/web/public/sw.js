const CACHE_VERSION = new URL(self.location.href).searchParams.get("v") || "legacy";
const CACHE_PREFIX = "eduflow-runtime-";
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const LEGACY_CACHE_NAMES = ["eduflow-v1"];
const PRECACHE_URLS = ["/manifest.json", "/icons/icon-192.svg", "/icons/icon-512.svg"];

function shouldHandleRequest(request, url) {
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return false;
  }

  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/uploads/") ||
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/@vite/") ||
    url.pathname === "/@react-refresh" ||
    url.pathname.startsWith("/node_modules/.vite/")
  ) {
    return false;
  }

  return true;
}

function isImmutableAsset(url) {
  return url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/");
}

async function cacheResponse(cache, request, response) {
  if (!response?.ok) return response;
  await cache.put(request, response.clone());
  return response;
}

function refreshCachedResponse(cache, request) {
  fetch(request)
    .then((response) => cacheResponse(cache, request, response))
    .catch(() => undefined);
}

// Install: precache explicit PWA resources.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => undefined),
  );
  self.skipWaiting();
});

// Activate: purge legacy and stale runtime caches.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) =>
                LEGACY_CACHE_NAMES.includes(name) ||
                (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME),
            )
            .map((name) => caches.delete(name)),
        ).then(() => self.clients.claim()),
      ),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Fetch: network-first for navigations, cache-first for immutable assets.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (!shouldHandleRequest(request, url)) return;

  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(fetch(request));
    return;
  }

  if (url.pathname === "/manifest.json") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const response = await fetch(request, { cache: "no-cache" });
          return cacheResponse(cache, request, response);
        } catch {
          return cache.match(request);
        }
      }),
    );
    return;
  }

  if (!isImmutableAsset(url)) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) {
        refreshCachedResponse(cache, request);
        return cached;
      }

      const response = await fetch(request);
      return cacheResponse(cache, request, response);
    }),
  );
});

// Push notifications.
self.addEventListener("push", (event) => {
  if (!event.data) return;

  const payload = event.data.json();

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || "/icons/icon-192.svg",
      badge: payload.badge || "/icons/icon-192.svg",
      data: { url: payload.url || "/" },
    }),
  );
});

// Notification click opens or focuses the app.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      for (const client of clients) {
        if (client.url === url && "focus" in client) return client.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
