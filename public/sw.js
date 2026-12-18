/* Service Worker minimaliste Planoka — compatible export statique & WebAPK Android */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_CACHES" && "caches" in self) {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.headers.has("authorization") || req.headers.has("range")) return;

  const url = new URL(req.url);
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  event.respondWith(fetch(req));
});
