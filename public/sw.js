/* ====================================================================
   PLANOKA SERVICE WORKER
   Orchestration Workbox & Cache Hors-Ligne
   ==================================================================== */

try {
  importScripts("https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js");
} catch (err) {
  console.warn("[PWA] Échec chargement Workbox CDN:", err);
}

const OFFLINE_FALLBACK_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>Planoka — Hors ligne</title>
  <style>
    body{margin:0;min-height:100dvh;display:flex;flex-direction:column;background:#f5f0e8;color:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    header{height:64px;display:flex;align-items:center;padding:0 24px;border-bottom:1px solid #e8e8e8;background:rgba(255,255,255,.9)}
    main{flex:1;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center}
    .card{max-width:380px}
    .mascot{width:150px;height:150px;object-fit:contain;margin:0 auto 12px;display:block}
    h1{font-size:1.4rem;margin:0 0 8px}
    p{font-size:.95rem;color:#3d3d3d;margin:0 0 22px;line-height:1.5}
    button{background:#e8610a;color:#fff;border:0;border-radius:9999px;padding:12px 26px;font-weight:600;cursor:pointer}
  </style>
</head>
<body>
  <header>
    <img src="/icons/logo.png" alt="Planoka" style="height:28px;width:auto" />
  </header>
  <main>
    <div class="card">
      <img src="/images/mascot-offline.png" alt="Planoka" class="mascot" />
      <h1>Vous êtes hors ligne</h1>
      <p>Vérifiez votre connexion internet pour explorer les derniers bons plans sur Planoka.</p>
      <button id="retry-btn" type="button">Réessayer</button>
    </div>
  </main>
  <script>document.getElementById("retry-btn")?.addEventListener("click",function(){window.location.reload();});</script>
</body>
</html>`;

if (typeof workbox !== "undefined") {
  workbox.setConfig({ debug: false });
  workbox.core.skipWaiting();
  workbox.core.clientsClaim();

  const CACHE_NAMES = {
    static: "planoka-static-v4",
    images: "planoka-images-v4",
    tiles: "planoka-map-tiles-v4",
  };

  /* Purge les anciens caches (ex: planoka-pages-v1, planoka-static-v1) pour éviter les ChunkLoadError */
  self.addEventListener("activate", (event) => {
    const validCaches = Object.values(CACHE_NAMES);
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("planoka-") && !validCaches.includes(key))
            .map((key) => caches.delete(key))
        )
      )
    );
  });

  /* 1. Pré-cache des assets critiques hors-ligne (sans HTML SSR dynamique figé) */
  workbox.precaching.precacheAndRoute([
    { url: "/images/mascot-offline.png", revision: "1.0.2" },
    { url: "/icons/icon-192x192.png", revision: "1.0.2" },
    { url: "/icons/logo.png", revision: "1.0.2" },
  ]);

  /* API responses and video/Range requests must always reach the network. */
  workbox.routing.registerRoute(
    ({ url }) => url.pathname.startsWith("/api/"),
    new workbox.strategies.NetworkOnly()
  );
  workbox.routing.registerRoute(
    ({ request, url }) =>
      request.headers.has("range") ||
      url.pathname.includes("/video/") ||
      /\.(mp4|webm|mov|m4v|m3u8)$/i.test(url.pathname),
    new workbox.strategies.NetworkOnly()
  );

  /* 2. Assets statiques Next.js (/_next/static/...) -> CacheFirst (noms déjà hashés de façon unique) */
  workbox.routing.registerRoute(
    ({ url }) => url.pathname.startsWith("/_next/static/"),
    new workbox.strategies.CacheFirst({
      cacheName: CACHE_NAMES.static,
      plugins: [
        new workbox.cacheableResponse.CacheableResponsePlugin({
          statuses: [0, 200],
        }),
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 150,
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

  /* 5. Navigation & Pages HTML -> Réseau direct (évite de servir un ancien HTML avec chunks 404) + Repli hors-ligne */
  workbox.routing.registerRoute(
    ({ request, url }) =>
      request.mode === "navigate" &&
      !url.pathname.startsWith("/__clerk") &&
      !url.pathname.startsWith("/api/") &&
      !url.searchParams.has("_rsc"),
    async ({ request }) => {
      try {
        return await fetch(request);
      } catch {
        return new Response(OFFLINE_FALLBACK_HTML, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
    }
  );
} else {
  console.warn("Workbox n'a pas pu être chargé dans le Service Worker Planoka.");
}

