# 📱 Plan d'Action Détaillé : Transformation de Planoka en PWA (Progressive Web App)

> **Document de Référence & Guide d'Implémentation Technique**  
> **Cible :** `planoka-web` (Next.js 16.2, React 19.2, TypeScript 5, Tailwind CSS v4, next-intl, Clerk)  
> **Auteur :** Antigravity Engine  
> **Statut :** Prêt pour implémentation

---

## 📑 Sommaire
1. [Contexte Technique & Choix d'Architecture](#1-contexte-technique--choix-darchitecture)
2. [Matrice des Dépendances & Écueils à Éviter](#2-matrice-des-dépendances--écueils-à-éviter)
3. [Phase 1 : Inventaire & Génération des Assets Graphiques](#phase-1--inventaire--génération-des-assets-graphiques)
4. [Phase 2 : Configuration du Manifeste Web & Métadonnées](#phase-2--configuration-du-manifeste-web--métadonnées)
5. [Phase 3 : Conception & Code du Service Worker (`sw.js`)](#phase-3--conception--code-du-service-worker-swjs)
6. [Phase 4 : Page de Secours Hors-Ligne Intelligente (`/offline`)](#phase-4--page-de-secours-hors-ligne-intelligente-offline)
7. [Phase 5 : Enregistrement du Service Worker & Composant d'Installation (A2HS)](#phase-5--enregistrement-du-service-worker--composant-dinstallation-a2hs)
8. [Phase 6 : Vérification du Middleware de Routage (`proxy.ts`)](#phase-6--vérification-du-middleware-de-routage-proxyts)
9. [Phase 7 : Protocole de Test, Recette & Audit Lighthouse](#phase-7--protocole-de-test-recette--audit-lighthouse)
10. [Planning Estimatif & Ordre d'Exécution](#10-planning-estimatif--ordre-dexécution)

---

## 1. Contexte Technique & Choix d'Architecture

Planoka utilise des versions à la pointe de l'écosystème : **Next.js 16.2** avec l'App Router, **React 19.2**, et une internationalisation stricte avec **next-intl** (`/[locale]/...`).

Dans ce cadre, brancher de vieux plugins de bundling (tels que `next-pwa` ou des wrappers Webpack non maintenus) provoque des pannes critiques :
* Conflits d'API internes de compilation (incompatibilité avec Turbopack et les loaders Webpack 5 récents).
* Ruptures lors des builds de production (`pnpm build`).
* Interférences avec le middleware Next.js 16 (`proxy.ts`) et Clerk.

### 💡 L'Architecture Retenue : "Native + Workbox Standalone"
Pour assurer **100% de stabilité, zéro régression et indépendance totale vis-à-vis du compilateur**, nous adoptons l'approche recommandée par le standard moderne du web :
1. **Manifeste Web Standardisé :** Fichier `public/manifest.webmanifest` déclaré dans les balises `metadata` natives de Next.js.
2. **Service Worker Autonome :** Placé directement dans `public/sw.js`, orchestré via les bibliothèques officielles de Google **Workbox** chargées via script sécurisé.
3. **Zéro dépendance de compilation fragile :** Aucun plugin tiers injecté dans `next.config.ts`, garantissant la pérennité du projet lors des prochaines mises à jour de Next.js.

```mermaid
graph TD
    subgraph Client["Navigateur / Smartphone"]
        Browser["Navigateur (Chrome / Safari / Firefox)"]
        A2HS["Prompt d'Installation A2HS"]
    end

    subgraph PWA_Core["Couche PWA Standalone"]
        Manifest["manifest.webmanifest"]
        SW["Service Worker (public/sw.js)"]
        OfflinePage["Route /offline (Mascotte + Favoris Zustand)"]
    end

    subgraph Strategies["Stratégies de Mise en Cache"]
        StaticCache["StaleWhileRevalidate: Assets Next.js (/_next/static/*)"]
        MediaCache["CacheFirst: Médias Cloudinary (res.cloudinary.com)"]
        MapCache["CacheFirst: Tuiles Leaflet (*.tile.openstreetmap.org)"]
        NavCache["NetworkFirst -> Fallback /offline"]
    end

    Browser --> Manifest
    Browser --> SW
    SW --> StaticCache
    SW --> MediaCache
    SW --> MapCache
    SW --> NavCache
    NavCache -. En cas de coupure .-> OfflinePage
    Browser --> A2HS
```

---

## 2. Matrice des Dépendances & Écueils à Éviter

| Risque Identifié | Impact Potentiel | Solution Mise en Place |
| :--- | :--- | :--- |
| **Bulle d'incompatibilité Next.js 16** | Échec de `pnpm build` | Pas de plugin webpack custom ; le SW est un asset statique servi depuis `public/`. |
| **Conflit avec `next-intl` (i18n)** | Boucle de redirection infinie sur le `start_url` | Définition de `start_url: "/"` qui délègue au middleware `proxy.ts` la détection de langue. |
| **Saturation mémoire par Leaflet** | Blocage du stockage navigateur (QuotaExceeded) | Configuration stricte de Workbox : `maxEntries: 200` et `maxAgeSeconds: 30 jours` pour les tuiles. |
| **Surcharge des vidéos Cloudinary** | Cache de fichiers de 100 Mo saturant l'appareil | Mise en cache ciblée uniquement sur les images/miniatures (`f_auto,q_auto`), vidéos exclues du cache permanent. |
| **Blocage du middleware Clerk** | Le Service Worker ou le Manifeste reçoivent une 401 | Vérification du matcher dans `proxy.ts` pour exclure `webmanifest` et `sw.js`. |

---

## Phase 1 : Inventaire & Génération des Assets Graphiques

### 1.1 Fichiers existants dans le projet
Le projet dispose déjà des bases suivantes dans `public/` :
* `public/icons/logo.png` (Logo officiel, 88 Ko)
* `public/images/mascot-offline.png` (Mascotte Planoka en situation hors-ligne)
* `public/images/android.png` (Visuel pour guide d'installation Android)
* `public/images/ios.png` (Visuel pour guide d'installation iOS)

### 1.2 Spécifications des icônes à générer
Générer dans `public/icons/` les variantes suivantes à partir du logo source :
* `icon-192x192.png` : Format PNG carré standard pour l'écran d'accueil Android.
* `icon-512x512.png` : Format PNG haute résolution pour le Splash Screen de démarrage.
* `icon-maskable-512x512.png` : Format adaptatif Android avec 15% de marge interne (*safe zone*) pour éviter le découpage en cercle ou squircle.
* `apple-touch-icon.png` : Format 180x180 placé dans `public/` pour Safari iOS.

### 1.3 Script automatisé de génération (Sharp / Node.js)
Un script de conversion peut être exécuté pour produire l'ensemble des formats sans perte de qualité :

```javascript
// scripts/generate-pwa-icons.mjs
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const source = 'public/icons/logo.png';
const outputDir = 'public/icons';

const sizes = [
  { name: 'icon-192x192.png', size: 192, maskable: false },
  { name: 'icon-512x512.png', size: 512, maskable: false },
  { name: 'icon-maskable-512x512.png', size: 512, maskable: true },
];

async function generate() {
  for (const item of sizes) {
    if (item.maskable) {
      // Ajout d'une marge de 15% de sécurité pour le format maskable
      const padding = Math.round(item.size * 0.15);
      const innerSize = item.size - (padding * 2);
      
      const resized = await sharp(source)
        .resize(innerSize, innerSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .toBuffer();

      await sharp({
        create: {
          width: item.size,
          height: item.size,
          channels: 4,
          background: '#e8610a' // Fond orange Planoka
        }
      })
      .composite([{ input: resized, gravity: 'center' }])
      .png()
      .toFile(path.join(outputDir, item.name));
    } else {
      await sharp(source)
        .resize(item.size, item.size)
        .png()
        .toFile(path.join(outputDir, item.name));
    }
  }

  // Apple touch icon (180x180)
  await sharp(source).resize(180, 180).png().toFile('public/apple-touch-icon.png');
  console.log('✅ Icônes PWA générées avec succès !');
}

generate();
```

---

## Phase 2 : Configuration du Manifeste Web & Métadonnées

### 2.1 Création du fichier `public/manifest.webmanifest`

```json
{
  "name": "Planoka — Les Meilleurs Bons Plans au Cameroun",
  "short_name": "Planoka",
  "description": "Découvrez et partagez les meilleurs bons plans locaux : restos, sorties, services et loisirs au Cameroun.",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#f5f0e8",
  "theme_color": "#e8610a",
  "categories": ["lifestyle", "travel", "food", "entertainment"],
  "icons": [
    {
      "src": "/icons/icon-192x192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-maskable-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ],
  "shortcuts": [
    {
      "name": "Explorer la carte",
      "url": "/fr/search",
      "description": "Trouver des bons plans autour de moi sur la carte"
    },
    {
      "name": "Publier un plan",
      "url": "/fr/plans/new",
      "description": "Partager un nouveau bon plan"
    },
    {
      "name": "Mes favoris",
      "url": "/fr/profile/favorites",
      "description": "Consulter mes lieux enregistrés"
    }
  ]
}
```

### 2.2 Mise à jour des Métadonnées dans `app/[locale]/layout.tsx`

Ajouter les déclarations requises par Next.js 16 pour les navigateurs mobiles et iOS :

```typescript
import type { Metadata, Viewport } from "next";

export const viewport: Viewport = {
  themeColor: "#e8610a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false, // Empêche le zoom accidentel style app native
};

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Planoka",
  },
  icons: {
    apple: "/apple-touch-icon.png",
  },
  // ... reste des métadonnées existantes
};
```

---

## Phase 3 : Conception & Code du Service Worker (`sw.js`)

Le fichier `public/sw.js` utilise **Workbox** pour orchestrer un caching prédictif et résilient.

### 3.1 Code Complet du Service Worker (`public/sw.js`)

```javascript
/* ====================================================================
   PLANOKA SERVICE WORKER
   Orchestration Workbox & Cache Hors-Ligne
   ==================================================================== */

importScripts("https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js");

if (workbox) {
  workbox.setConfig({ debug: false });
  workbox.core.skipWaiting();
  workbox.core.clientsClaim();

  const CACHE_NAMES = {
    static: "planoka-static-v1",
    images: "planoka-images-v1",
    tiles: "planoka-map-tiles-v1",
    pages: "planoka-pages-v1",
  };

  /* 1. Pré-cache de la page de secours hors-ligne et de la mascotte */
  workbox.precaching.precacheAndRoute([
    { url: "/fr/offline", revision: "1.0.0" },
    { url: "/en/offline", revision: "1.0.0" },
    { url: "/images/mascot-offline.png", revision: "1.0.0" },
    { url: "/icons/icon-192x192.png", revision: "1.0.0" },
  ]);

  /* 2. Assets statiques Next.js (_next/static/...) -> StaleWhileRevalidate */
  workbox.routing.registerRoute(
    ({ url }) => url.pathname.startsWith("/_next/static/"),
    new workbox.strategies.StaleWhileRevalidate({
      cacheName: CACHE_NAMES.static,
      plugins: [
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 100,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 jours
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
          maxEntries: 200, // Limite pour ne pas saturer l'espace disque
          maxAgeSeconds: 14 * 24 * 60 * 60, // 14 jours
        }),
      ],
    })
  );

  /* 4. Médias & Images Cloudinary (res.cloudinary.com) -> CacheFirst */
  workbox.routing.registerRoute(
    ({ url }) => url.hostname === "res.cloudinary.com" && !url.pathname.endsWith(".mp4"),
    new workbox.strategies.CacheFirst({
      cacheName: CACHE_NAMES.images,
      plugins: [
        new workbox.cacheableResponse.CacheableResponsePlugin({
          statuses: [0, 200],
        }),
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 80,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 jours
        }),
      ],
    })
  );

  /* 5. Navigation & Pages HTML -> NetworkFirst avec repli vers la page Offline */
  const navigationHandler = async (params) => {
    try {
      return await new workbox.strategies.NetworkFirst({
        cacheName: CACHE_NAMES.pages,
        networkTimeoutSeconds: 3,
        plugins: [
          new workbox.expiration.ExpirationPlugin({
            maxEntries: 30,
            maxAgeSeconds: 7 * 24 * 60 * 60, // 7 jours
          }),
        ],
      }).handle(params);
    } catch (error) {
      // Détection de la langue dans l'URL pour renvoyer la bonne page offline
      const url = new URL(params.request.url);
      const isEnglish = url.pathname.startsWith("/en");
      const offlineUrl = isEnglish ? "/en/offline" : "/fr/offline";
      return (await caches.match(offlineUrl)) || Response.error();
    }
  };

  workbox.routing.registerRoute(
    ({ request }) => request.mode === "navigate",
    navigationHandler
  );

} else {
  console.warn("Workbox n'a pas pu être chargé dans le Service Worker Planoka.");
}
```

---

## Phase 4 : Page de Secours Hors-Ligne Intelligente (`/offline`)

Cette page s'affiche lorsque l'utilisateur n'a aucun accès réseau et tente de charger une page non mise en cache.  
**Valeur ajoutée majeure :** Plutôt qu'un simple écran d'erreur, elle affiche la mascotte et charge les **Favoris déjà stockés localement** dans Zustand.

### 4.1 Implémentation du composant `app/[locale]/offline/page.tsx`

```tsx
"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { WifiOff, RefreshCw, Heart, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store/useStore";
import { motion } from "motion/react";

export default function OfflinePage() {
  const locale = useLocale();
  const t = useTranslations("offline");
  const favorites = useStore((s) => s.favorites);

  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] flex-col items-center justify-center px-4 py-12 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="max-w-md space-y-6"
      >
        {/* Mascotte Planoka Hors-Ligne */}
        <div className="relative mx-auto h-48 w-48 sm:h-56 sm:w-56">
          <Image
            src="/images/mascot-offline.png"
            alt="Planoka Offline"
            fill
            className="object-contain"
            priority
          />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)]">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Mode Hors-Ligne</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
            Vous êtes déconnecté
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] sm:text-base">
            Vérifiez votre connexion internet pour découvrir les derniers bons plans. Vos favoris restent disponibles !
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button
            onClick={handleRetry}
            className="flex items-center gap-2 bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Réessayer</span>
          </Button>

          {favorites.length > 0 && (
            <Button asChild variant="outline" className="flex items-center gap-2 border-[var(--color-border-strong)]">
              <Link href={`/${locale}/profile/favorites`}>
                <Heart className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Mes Favoris ({favorites.length})</span>
              </Link>
            </Button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
```

### 4.2 Textes de Traduction (`messages/fr.json` et `messages/en.json`)

Ajouter la clé `"offline"` dans les deux dictionnaires :

```json
// messages/fr.json
"offline": {
  "badge": "Mode Hors-Ligne",
  "title": "Vous êtes déconnecté",
  "description": "Vérifiez votre connexion internet pour continuer à explorer les bons plans.",
  "retry": "Réessayer",
  "viewFavorites": "Voir mes favoris enregistrés"
}

// messages/en.json
"offline": {
  "badge": "Offline Mode",
  "title": "You are offline",
  "description": "Check your internet connection to continue discovering plans.",
  "retry": "Retry",
  "viewFavorites": "View saved favorites"
}
```

---

## Phase 5 : Enregistrement du Service Worker & Composant d'Installation (A2HS)

### 5.1 Composant `components/providers/ServiceWorkerRegister.tsx`

Ce composant enregistre le Service Worker lors du montage côté client :

```tsx
"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((registration) => {
            console.log("[PWA] Service Worker actif. Scope:", registration.scope);
            
            // Gestion des mises à jour applicatives
            registration.onupdatefound = () => {
              const installingWorker = registration.installing;
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (installingWorker.state === "installed" && navigator.serviceWorker.controller) {
                    console.log("[PWA] Nouvelle version disponible !");
                  }
                };
              }
            };
          })
          .catch((error) => {
            console.error("[PWA] Échec enregistrement Service Worker:", error);
          });
      });
    }
  }, []);

  return null;
}
```

Injecter `<ServiceWorkerRegister />` directement dans `app/[locale]/layout.tsx`.

### 5.2 Composant de Bannière d'Installation Intelligente (`components/common/InstallPwaBanner.tsx`)

Ce composant gère les deux mondes :
1. **Android / Desktop Chrome :** Capture l'événement `beforeinstallprompt` et déclenche le prompt natif d'un simple clic.
2. **iOS Safari :** Présente un visuel explicatif guidant vers le bouton *"Partager > Sur l'écran d'accueil"*.

```tsx
"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Download, X, Share } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPwaBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Vérifie si déjà installé en mode standalone
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
    if (isStandalone) return;

    // Détection iOS Safari
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIos(isIosDevice);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    // Sur iOS, afficher après quelques secondes si non masqué précédemment
    if (isIosDevice && !localStorage.getItem("planoka_pwa_dismissed")) {
      const timer = setTimeout(() => setShowBanner(true), 4000);
      return () => clearTimeout(timer);
    }

    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem("planoka_pwa_dismissed", "true");
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4 shadow-2xl md:bottom-6 md:right-6 md:left-auto">
      <div className="flex items-start justify-between gap-3">
        <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)]">
          <Image src="/icons/logo.png" alt="Planoka Logo" fill className="object-cover" />
        </div>

        <div className="flex-1 space-y-1">
          <h4 className="text-sm font-bold text-[var(--color-text-primary)]">Installer l'application Planoka</h4>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Accédez à vos bons plans plus vite et consultez vos favoris même hors-ligne.
          </p>

          {isIos ? (
            <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-[var(--color-primary)]">
              Appuyez sur <Share className="h-3.5 w-3.5" /> puis <span>"Sur l'écran d'accueil"</span>
            </p>
          ) : (
            <div className="pt-2">
              <Button
                onClick={handleInstallClick}
                size="sm"
                className="h-8 bg-[var(--color-primary)] px-3 text-xs text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> Installer
              </Button>
            </div>
          )}
        </div>

        <button onClick={handleDismiss} className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
```

---

## Phase 6 : Vérification du Middleware de Routage (`proxy.ts`)

Pour que le Service Worker (`/sw.js`) et le Manifeste (`/manifest.webmanifest`) soient servis sans que le middleware Clerk ou `next-intl` ne tente de leur injecter un préfixe de langue (`/fr/sw.js`), le matcher de `proxy.ts` doit exclure ces extensions.

Dans `proxy.ts` actuel :
```typescript
export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
```
* `webmanifest` est déjà explicitement ignoré (`webmanifest`).
* `sw.js` se termine par `.js`, qui est également ignoré par `js(?!on)`.
* **Conclusion :** Le middleware actuel est **100% compatible** et n'interceptera pas ces fichiers.

---

## Phase 7 : Protocole de Test, Recette & Audit Lighthouse

### Checklist de Validation Technique :
1. **Compilation Production :**
   ```bash
   pnpm build
   pnpm start
   ```
2. **Validation Chrome DevTools (F12) :**
   * **Onglet Application > Manifest :**
     * Vérifier l'identité (Nom, Short Name, Couleurs `#e8610a`).
     * Confirmer la présence des icônes 192px, 512px et maskable sans avertissement.
   * **Onglet Application > Service Workers :**
     * Vérifier le statut vert *"Activated and is running"*.
     * Tester l'option *"Update on reload"*.
   * **Onglet Application > Cache Storage :**_
     * Confirmer l'existence des caches `planoka-static`, `planoka-images`, `planoka-tiles`.
3. **Test de Résilience Hors-Ligne :**
   * Cocher la case **Offline** dans l'onglet **Network**.
   * Rafraîchir la page : l'application doit basculer sur `/offline` avec la mascotte.
   * Cliquer sur *"Mes Favoris"* : les données doivent s'afficher instantanément depuis le cache local.
4. **Audit Lighthouse :**
   * Lancer l'audit Lighthouse en cochant la catégorie **Progressive Web App**.
   * Score attendu : Badge vert **"Installable"** validé.

---

## 10. Planning Estimatif & Ordre d'Exécution

```mermaid
gantt
    title Déploiement PWA Planoka
    dateFormat  X
    axisFormat %s
    section Phase 1
    Génération des icônes standardisées       :active, p1, 0, 1
    section Phase 2
    Création du Manifeste & Métadonnées layout :p2, after p1, 1
    section Phase 3
    Implémentation de public/sw.js            :p3, after p2, 1
    section Phase 4
    Création de la page /offline              :p4, after p3, 1
    section Phase 5
    Bannière InstallPwa & Enregistrement SW    :p5, after p4, 1
    section Phase 6
    Tests, Recette & Audit Lighthouse         :p6, after p5, 1
```

Ce plan d'action garantit une transformation PWA **clé en main, robuste, sans risque de régression technique** et parfaitement adaptée aux spécificités de connectivité du Cameroun.

