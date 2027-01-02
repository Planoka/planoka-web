const WORKER_VERSION = "v3";
const CACHE_PREFIX = "planoka-";
const STATIC_CACHE_NAME = `${CACHE_PREFIX}static-${WORKER_VERSION}`;
const PUBLIC_API_CACHE_NAME = `${CACHE_PREFIX}api-${WORKER_VERSION}`;
const MEDIA_CACHE_NAME = `${CACHE_PREFIX}media-${WORKER_VERSION}`;
const ACTIVE_CACHES = new Set([STATIC_CACHE_NAME, PUBLIC_API_CACHE_NAME, MEDIA_CACHE_NAME]);
const MAX_MEDIA_ENTRIES = 80;
const APP_SHELL_ASSETS = [
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/logo.png",
];
const API_HOSTS = new Set(["planoka-api.vercel.app"]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(name))
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "CLEAR_CACHES" || !("caches" in self)) return;

  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX))
            .map((key) => caches.delete(key)),
        ),
      ),
  );
});

function isNextDataRequest(request, url) {
  return (
    url.searchParams.has("_rsc") ||
    url.pathname.startsWith("/_next/data/") ||
    request.headers.has("rsc") ||
    request.headers.has("next-router-state-tree") ||
    request.headers.has("next-router-prefetch") ||
    request.headers.has("next-url") ||
    request.headers.has("x-nextjs-data") ||
    request.headers.get("accept")?.includes("text/x-component")
  );
}

function isCloudinaryImage(request, url) {
  return (
    request.method === "GET" &&
    url.hostname === "res.cloudinary.com" &&
    request.destination === "image" &&
    !request.headers.has("range")
  );
}

function isPublicAllowlistedApi(request, url) {
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    request.headers.has("authorization")
  ) {
    return false;
  }
  const p = url.pathname;
  if (p === "/api/categories" || p === "/api/feed/top") return true;
  if (p === "/api/plans") {
    return !url.searchParams.has("favoritedBy") && !url.searchParams.has("boostedBy");
  }
  return /^\/api\/plans\/[0-9a-f-]{36}$/i.test(p);
}

function shouldBypass(request, url) {
  if (isCloudinaryImage(request, url) || isPublicAllowlistedApi(request, url)) {
    return false;
  }
  return (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.hostname.toLowerCase().includes("clerk") ||
    API_HOSTS.has(url.hostname.toLowerCase()) ||
    url.pathname.startsWith("/npm/@clerk/") ||
    url.pathname.startsWith("/v1/client") ||
    url.pathname.startsWith("/__clerk") ||
    url.pathname === "/api" ||
    url.pathname.startsWith("/api/") ||
    isNextDataRequest(request, url) ||
    request.headers.has("authorization") ||
    request.headers.has("range") ||
    request.destination === "video" ||
    request.destination === "audio"
  );
}

function isPublicStaticAsset(request, url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/images/") ||
    request.destination === "font" ||
    /\.(?:eot|otf|ttf|woff2?)$/i.test(url.pathname)
  );
}

function isCacheablePublicResponse(response) {
  const cacheControl = response.headers.get("cache-control") || "";
  const vary = response.headers.get("vary") || "";

  return (
    response.status === 200 &&
    response.type === "basic" &&
    !response.headers.has("set-cookie") &&
    !/\b(?:private|no-store)\b/i.test(cacheControl) &&
    vary.trim() !== "*"
  );
}

async function updateStaticCache(cache, request) {
  try {
    const publicRequest = new Request(request, { credentials: "omit" });
    const response = await fetch(publicRequest);
    if (isCacheablePublicResponse(response)) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.warn("[PWA] Static asset refresh failed:", error);
    throw error;
  }
}

async function cacheFirst(request) {
  let cache;
  try {
    cache = await caches.open(STATIC_CACHE_NAME);
    const cachedResponse = await cache.match(request);
    if (cachedResponse) return cachedResponse;
    return await updateStaticCache(cache, request);
  } catch (error) {
    console.warn("[PWA] Static asset cache failed:", error);
    try {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) return cachedResponse;
    } catch (cacheError) {
      console.warn("[PWA] Static asset fallback cache failed:", cacheError);
    }
    try {
      return await fetch(request);
    } catch {
      return Response.error();
    }
  }
}

function offlineFallback(pathname) {
  const locale = pathname.split("/").filter(Boolean)[0] === "en" ? "en" : "fr";
  const content =
    locale === "en"
      ? {
          title: "You are offline",
          message: "Planoka is temporarily unavailable without an internet connection.",
          retry: "Try again",
        }
      : {
          title: "Vous êtes hors connexion",
          message: "Planoka est temporairement indisponible sans connexion Internet.",
          retry: "Réessayer",
        };

  return new Response(
    `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f5f0e8"><title>${content.title} — Planoka</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f0e8;color:#171717;font:16px system-ui,sans-serif"><main style="max-width:30rem;padding:2rem;text-align:center"><strong style="color:#e8610a">Planoka</strong><h1>${content.title}</h1><p>${content.message}</p><a style="display:inline-block;margin-top:1rem;color:#c64e08" href="${pathname}">${content.retry}</a></main></body></html>`,
    {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

async function staleWhileRevalidatePublicApi(request) {
  const cache = await caches.open(PUBLIC_API_CACHE_NAME);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then(async (response) => {
      const cc = response.headers.get("cache-control") || "";
      if (
        response.status === 200 &&
        !/\b(?:private|no-store)\b/i.test(cc)
      ) {
        await cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const networkResponse = await networkPromise;
  return networkResponse || Response.error();
}

async function cacheFirstMedia(request) {
  const cache = await caches.open(MEDIA_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(new Request(request.url, { mode: "cors", credentials: "omit" }));
    if (response.ok) {
      await cache.put(request, response.clone());
      const keys = await cache.keys();
      if (keys.length > MAX_MEDIA_ENTRIES) {
        await cache.delete(keys[0]);
      }
    }
    return response;
  } catch {
    return Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (shouldBypass(request, url)) return;

  if (isPublicAllowlistedApi(request, url)) {
    event.respondWith(staleWhileRevalidatePublicApi(request));
    return;
  }

  if (isCloudinaryImage(request, url)) {
    event.respondWith(cacheFirstMedia(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => offlineFallback(url.pathname)));
    return;
  }

  if (isPublicStaticAsset(request, url)) {
    event.respondWith(cacheFirst(request));
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: "Planoka", body: event.data.text() };
  }

  const title = typeof data.title === "string" && data.title ? data.title : "Planoka";
  const options = {
    body: typeof data.body === "string" ? data.body : "",
    icon: typeof data.icon === "string" ? data.icon : "/icons/icon-192.png",
    badge: typeof data.badge === "string" ? data.badge : "/icons/badge-96.png",
    tag: typeof data.tag === "string" ? data.tag : `planoka-${Date.now()}`,
    renotify: true,
    vibrate: [150, 75, 150],
    data: {
      url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/fr/notifications",
    },
  };

  const unreadCount = typeof data.unreadCount === "number" ? data.unreadCount : undefined;
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      typeof unreadCount === "number" && "setAppBadge" in self.navigator
        ? self.navigator.setAppBadge(unreadCount).catch(() => {})
        : Promise.resolve(),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    event.notification?.data?.url && typeof event.notification.data.url === "string"
      ? event.notification.data.url
      : "/fr/notifications";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const sub = await self.registration.pushManager.subscribe(
          event.oldSubscription?.options || { userVisibleOnly: true },
        );
        const json = sub.toJSON();
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          await fetch("/api/push/subscription", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: json.endpoint,
              keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
            }),
          });
        }
      } catch {
        // Ignore resubscribe failure when user session is absent
      }
    })(),
  );
});
