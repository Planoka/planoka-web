/* ====================================================================
   PLANOKA SERVICE WORKER
   Orchestration Workbox & Cache Hors-Ligne
   ==================================================================== */

importScripts("https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js");

const OFFLINE_FALLBACK_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>Planoka — Hors ligne</title>
  <style>
    body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#f5f0e8;color:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px;text-align:center}
    .card{max-width:360px}
    h1{font-size:1.35rem;margin:0 0 8px}
    p{font-size:.95rem;color:#3d3d3d;margin:0 0 20px}
    button{background:#e8610a;color:#fff;border:0;border-radius:9999px;padding:12px 24px;font-weight:600;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <h1>Vous êtes hors ligne</h1>
    <p>Vérifiez votre connexion internet pour explorer les derniers bons plans sur Planoka.</p>
    <button onclick="window.location.reload()">Réessayer</button>
  </div>
</body>
</html>`;

if (typeof workbox !== "undefined") {
  workbox.setConfig({ debug: false });
  workbox.core.skipWaiting();
  workbox.core.clientsClaim();

  const CACHE_NAMES = {
    static: "planoka-static-v1",
    images: "planoka-images-v1",
    tiles: "planoka-map-tiles-v1",
    pages: "planoka-pages-v1",
  };

  /* 1. Pré-cache de la page de secours hors-ligne et des assets critiques */
  workbox.precaching.precacheAndRoute([
    { url: "/fr/offline", revision: "1.0.0" },
    { url: "/en/offline", revision: "1.0.0" },
    { url: "/images/mascot-offline.png", revision: "1.0.0" },
    { url: "/icons/icon-192x192.png", revision: "1.0.0" },
  ]);

  /* 2. Assets statiques Next.js (/_next/static/...) -> StaleWhileRevalidate */
  workbox.routing.registerRoute(
    ({ url }) => url.pathname.startsWith("/_next/static/"),
    new workbox.strategies.StaleWhileRevalidate({
      cacheName: CACHE_NAMES.static,
      plugins: [
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 120,
          maxAgeSeconds: 30 * 24 * 60 * 60,
        }),
      ],
    })
  );

  /* 3. Tuiles cartographiques Leaflet (*.tile.openstreetmap.org) -> CacheFirst */
  workbox.routing.registerRoute(
    ({ url }) => url.hostname.includes("tile.openstreetmap.org"),
    new workbox.strategies.CacheFirst({
      cacheName: CACHE_NAMES.tiles,
      plugins: [
        new workbox.cacheableResponse.CacheableResponsePlugin({
          statuses: [0, 200],
        }),
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 200,
          maxAgeSeconds: 14 * 24 * 60 * 60,
        }),
      ],
    })
  );

  /* 4. Images Cloudinary uniquement (hors vidéos) -> CacheFirst */
  workbox.routing.registerRoute(
    ({ url }) =>
      url.hostname === "res.cloudinary.com" &&
      !url.pathname.includes("/video/") &&
      !/\.(mp4|webm|mov|m4v)$/i.test(url.pathname),
    new workbox.strategies.CacheFirst({
      cacheName: CACHE_NAMES.images,
      plugins: [
        new workbox.cacheableResponse.CacheableResponsePlugin({
          statuses: [0, 200],
        }),
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 100,
          maxAgeSeconds: 30 * 24 * 60 * 60,
        }),
      ],
    })
  );

  /* 5. Navigation & Pages HTML -> NetworkFirst silencieux (jamais d'API/RSC en cache) */
  const networkFirstPages = new workbox.strategies.NetworkFirst({
    cacheName: CACHE_NAMES.pages,
    networkTimeoutSeconds: 3,
    plugins: [
      new workbox.expiration.ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 24 * 60 * 60,
      }),
    ],
  });

  workbox.routing.registerRoute(
    ({ request, url }) =>
      request.mode === "navigate" &&
      !url.pathname.startsWith("/__clerk") &&
      !url.pathname.startsWith("/api/") &&
      !url.searchParams.has("_rsc"),
    async (params) => {
      try {
        const response = await networkFirstPages.handle(params);
        if (response) return response;
      } catch {
        // Repli offline ci-dessous
      }

      const reqUrl = new URL(params.request.url);
      const offlineUrl = reqUrl.pathname.startsWith("/en") ? "/en/offline" : "/fr/offline";
      const cachedOffline =
        (await workbox.precaching.matchPrecache(offlineUrl)) ||
        (await caches.match(offlineUrl));

      if (cachedOffline) return cachedOffline;

      return new Response(OFFLINE_FALLBACK_HTML, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
  );
} else {
  console.warn("Workbox n'a pas pu être chargé dans le Service Worker Planoka.");
}

