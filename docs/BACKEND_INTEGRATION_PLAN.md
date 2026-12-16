# PLANOKA Web Client — Plan d'Intégration Backend Ultra-Détaillé

> **Document de Référence & Feuille de Route Technique**  
> **Dépôt API Backend :** [https://github.com/Planoka/planoka-api](https://github.com/Planoka/planoka-api) *(déjà utilisé par l'app mobile Planoka)*  
> **API Hébergée :** `https://planoka-api.vercel.app`  
> **URL de Test dans la Doc Bruno :** `http://localhost:3000/api/...` *(voir note sur le conflit de port ci-dessous)*  
> **Collection API de Référence :** [Planoka webclient.yml](../Planoka%20webclient.yml) (9 dossiers, 21 endpoints testés)  
> **Dernière révision :** Audit croisé entre `Planoka webclient.yml` et le code source actuel de `planoka-web`.

---

## Sommaire

1. [Vue d'Ensemble & Architecture Cible](#1-vue-densemble--architecture-cible)
2. [Audit Complet des Écarts Actuels (Frontend vs API YAML)](#2-audit-complet-des-écarts-actuels-frontend-vs-api-yaml)
3. [Inventaire Complet des 21 Endpoints (Planoka webclient.yml)](#3-inventaire-complet-des-21-endpoints-planoka-webclientyml)
4. [Phase 0 : Socle Réseau, Variables d'Env, `lib/api.ts` & Cache Unifié](#phase-0--socle-réseau-variables-denv-libapits--cache-unifié)
5. [Phase 1 : Authentification Clerk, Synchronisation BD & Profil Courant](#phase-1--authentification-clerk-synchronisation-bd--profil-courant)
6. [Phase 2 : Référentiel des Catégories & Suppression du Mapping `cat-1..8`](#phase-2--référentiel-des-catégories--suppression-du-mapping-cat-18)
7. [Phase 3 : Feeds (`top` & `recommended`), Liste `/plans` & Recherche Carte](#phase-3--feeds-top--recommended-liste-plans--recherche-carte)
8. [Phase 4 : Fiche Détail d'un Plan, Boost, Favori, Partage & Signalement](#phase-4--fiche-détail-dun-plan-boost-favori-partage--signalement)
9. [Phase 5 : Espace Commentaires (Lecture, Création, Suppression)](#phase-5--espace-commentaires-lecture-création-suppression)
10. [Phase 6 : Upload Médias Cloudinary & CRUD Complet des Plans](#phase-6--upload-médias-cloudinary--crud-complet-des-plans)
11. [Phase 7 : Profil Public Créateur, Système Follow & Collection Favoris](#phase-7--profil-public-créateur-système-follow--collection-favoris)
12. [Phase 8 : Moteur de Recherche Global (`/api/search`)](#phase-8--moteur-de-recherche-global-apisearch)
13. [Phase 9 : Nettoyage Final des Mocks, Résilience & Validation E2E](#phase-9--nettoyage-final-des-mocks-résilience--validation-e2e)
14. [Matrice Ordre d'Exécution & Critères de Validation](#matrice-ordre-dexécution--critères-de-validation)

---

## 1. Vue d'Ensemble & Architecture Cible

L'application web **Planoka** (`Next.js App Router` + `Clerk` + `TanStack Query` + `Zustand` + `Axios`) doit consommer exactement la même API REST que l'application mobile (`Planoka/planoka-api`).

### Flux de Données Cible

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       PLANOKA WEB (Next.js App Router)                  │
│                                                                         │
│  1. Session Clerk (<ClerkProvider>)                                     │
│     └─► components/providers/AuthSync.tsx                               │
│         ├─► POST /api/auth/sync  (synchronise l'utilisateur Clerk en BD) │
│         └─► GET  /api/users/me   (hydrate Zustand useStore.currentUser) │
│                                                                         │
│  2. Pages & Composants UI                                               │
│     └─► Hooks TanStack Query (hooks/use*.ts) + Clés (lib/queryKeys.ts)  │
│         └─► Couche API Typée (lib/api.ts)                               │
│             └─► Intercepteur Axios : Authorization: Bearer <Clerk JWT>  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS (JSON / multipart/form-data)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                  PLANOKA API (https://planoka-api.vercel.app)           │
│                                                                         │
│  Modules : auth/sync · users · categories · plans · feed ·              │
│            comments · interactions (boost/favorite/share) ·             │
│            upload (Cloudinary) · report · search                        │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Audit Complet des Écarts Actuels (Frontend vs API YAML)

> **À lire impérativement avant de coder :** L'inspection croisée entre `Planoka webclient.yml` et le code existant de `planoka-web` montre **10 écarts bloquants** qui provoqueront des erreurs 400/401/404/CORS si on se contente de passer `USE_MOCK` à `false`.

| # | Zone / Fichier | État Actuel dans `planoka-web` | Contrat Réel dans `Planoka webclient.yml` | Correction Obligatoire |
|:---:|---|---|---|---|
| **1** | **Port / Base URL**<br>`lib/api.ts`, `next.config.ts` & `.env.local` | En développement, le navigateur appelle l’API via le serveur Next.js local ; celui-ci relaie `/api/*` vers `NEXT_PUBLIC_API_URL` (par défaut `https://planoka-api.vercel.app`). | Un appel direct du navigateur depuis `http://localhost:3000` vers l’API de production est bloqué par CORS, qui n’autorise que les origines de production configurées. | Garder `NEXT_PUBLIC_API_URL=https://planoka-api.vercel.app` pour l’API hébergée, ou le définir sur `http://localhost:3001` si l’API locale tourne sur ce port. Le proxy de développement évite CORS sans autoriser localhost en production. |
| **2** | **Intérêts Utilisateur**<br>`lib/api.ts` L.84-85 | Envoie `{ categories }` (`string[]`). | `POST /api/users/me/interests` attend **`{ "categoryIds": ["uuid"] }`** (L.142-147 du YAML). | Renommer le champ envoyé en `categoryIds` et passer les vrais UUIDs de `/api/categories`. |
| **3** | **Création de Plan & Médias**<br>`lib/api.ts` L.52-55 & `AddPlanForm.tsx` L.283-308 | Envoie `multipart/form-data` directement sur `POST /api/plans` avec `categorie_id`, `image`, `video`. | Flow en **2 requêtes distinctes** dans le YAML :<br>1) `POST /api/upload` (`multipart/form-data`, clé **`file`**)<br>2) `POST /api/plans` en **`application/json`** avec **`categoryIds: ["uuid"]`** (L.273-283). | Uploader d'abord via `uploadApi.uploadMedia(file)` (clé `file`), puis envoyer du **JSON** à `POST /api/plans` avec `categoryIds: [id]`. *(Vérifier le nom exact du champ URL média dans le DTO de `Planoka/planoka-api`)* |
| **4** | **Édition d'un Plan**<br>`lib/api.ts` L.57-58 | Typé `Partial<{ titre: string; description: string }>`. | `PATCH /api/plans/:id` accepte aussi `"ville"` (L.179 du YAML), et potentiellement `categoryIds`/média. | Étendre le type de `plansApi.update()` à `ville`, `categoryIds`, etc. |
| **5** | **Signalement (Report)**<br>`lib/api.ts` L.73 & `types/index.ts` L.10 | `ReportReason` est en **minuscules** (`"contenu_inapproprie"`) et `plansApi.report` n'envoie pas `description`. | `POST /api/plans/:Id/report` attend `{ "raison": "CONTENU_INAPPROPRIE", "description": "..." }` (L.586-589, **MAJUSCULES**). | Mettre à jour `ReportReason` (`CONTENU_INAPPROPRIE`, `SPAM`, `FAUSSE_INFO`, `AUTRE` — à confirmer dans l'enum backend) et ajouter `description?: string`. |
| **6** | **Bug Critique Commentaires**<br>`hooks/useComments.ts` L.15 & L.57 | Utilise `fetch('/api/plans/...')` en URL relative (tape Next.js `localhost:3000` sans token Clerk !) au lieu de `plansApi`. Pas de `DELETE`. | `GET/POST /api/plans/:planId/comments` et `DELETE /api/plans/:planId/comments/:commentId` avec Bearer Token. | Remplacer `fetch` par `plansApi.getComments`, `plansApi.addComment` et ajouter `plansApi.deleteComment`. |
| **7** | **Clés React Query divergentes**<br>`lib/queryKeys.ts` vs `hooks/*.ts` | `usePlans` utilise `["plans", id]`, `useComments` utilise `["comments", planId]`, mais `lib/queryKeys.ts` définit `["plans", "detail", id]` et `["plans", planId, "comments"]`. | Invalidation de cache impossible si les hooks n'utilisent pas les mêmes clés. | Importer et utiliser exclusivement `queryKeys` de `lib/queryKeys.ts` dans tous les hooks. |
| **8** | **Sync Auth absente**<br>`components/providers/AuthSync.tsx` | Appelle uniquement `usersApi.getMe()` (`GET /api/users/me`). | `POST /api/auth/sync` doit être appelé pour créer/synchroniser le user Clerk dans la BD backend. | Appeler `authApi.sync()` avant `usersApi.getMe()` dans `AuthSync.tsx` dès que Clerk est connecté. |
| **9** | **Catégories codées en dur (`cat-1`..`cat-8`)**<br>12+ fichiers UI & Zod | `lib/validations/plan.ts`, `CategoryPills.tsx`, `CategoryFilter.tsx`, `PlanCard.tsx`, `AddPlanForm.tsx`, `plans/page.tsx`, etc. utilisent `"cat-1"`..`"cat-8"`. | Les catégories réelles du backend ont des **UUIDs** (ex: `"0ad088a6-db72-4acd-a7f1-82a309b9a61b"`). | Charger `GET /api/categories` via `useCategories()`, assouplir Zod, et mapper couleurs/icônes par **slug** plutôt que par ID `cat-*`. |
| **10** | **Endpoints manquants & Mocks en dur**<br>`lib/api.ts` + 8 pages | `USE_MOCK = true` dupliqué dans 4 fichiers + appels directs à `getPlansWithDetails()` dans Landing, Profile, Favorites, Search, Discover. | Plusieurs endpoints YAML (`feed/top`, `map-search`, `users/:id/follow`, `users/me` PATCH, `upload/delete`, `search`) absents de `lib/api.ts`. | Centraliser `IS_MOCK_MODE` via `process.env.NEXT_PUBLIC_USE_MOCK`, compléter `lib/api.ts` et brancher les hooks partout. |

### Notes Spécifiques sur `Planoka webclient.yml` (Artefacts Bruno à Connaître)
Lors de la lecture de `Planoka webclient.yml`, attention à ces 4 particularités liées à l'export Bruno :
1. **Corps JSON parasite sur `GET` et `DELETE` commentaires (L.334-339 et L.363-368) :** Les requêtes `GET /api/plans/:planId/comments` et `DELETE /api/plans/:planId/comments/:commentId` contiennent `{ "contenu": "tres beau spot" }` dans le YAML (copie depuis le POST dans Bruno). **Ne jamais envoyer de body dans un `GET`** côté navigateur/Axios (erreur HTTP / rejet Fetch).
2. **Nom trompeur sur `GET /api/search?q=re` (L.607) :** L'item s'appelle `"signaler un post"` dans le dossier `"recherche tout type de chose"`. L'URL réelle est bien `GET /api/search?q=...`.
3. **Casse des paramètres de chemin :** Le YAML alterne `:id` (`plans/:id`, `users/:id`), `:Id` (`plans/:Id/boost`, `plans/:Id/favorite`, `plans/:Id/share`, `plans/:Id/report`) et `:planId` (`plans/:planId/comments`). Côté client Axios, les URLs sont interpolées avec la valeur UUID réelle.
4. **Enveloppe de réponse HTTP :** Certaines routes du backend `planoka-api` peuvent renvoyer `{ data: ... }`, `{ plans: ... }` ou directement un tableau/objet JSON, comme le montre `AuthSync.tsx` L.28 (`response.data.data`) vs `usePlans.ts` L.26 (`data as Plan[]`). **Il faut inspecter chaque réponse réelle (ou le code de `Planoka/planoka-api`) lors de chaque phase et normaliser dans `lib/api.ts`.**

---

## 3. Inventaire Complet des 21 Endpoints (`Planoka webclient.yml`)

| Dossier YAML | Méthode | Endpoint Exact | Paramètres / Body (YAML) | Phase |
|---|---|---|---|---|
| **users** | `POST` | `/api/auth/sync` | Header `Authorization: Bearer <token>` | Phase 1 |
| **users** | `GET` | `/api/users/me` | Header `Authorization: Bearer <token>` | Phase 1 |
| **users** | `PATCH` | `/api/users/me` | JSON `{ "nom": "Stephanie" }` *(+ autres champs profil)* | Phase 1 |
| **users** | `POST` | `/api/users/me/interests` | JSON `{ "categoryIds": ["uuid"] }` | Phase 1 |
| **users** | `GET` | `/api/users/me/favorites` | Header `Authorization: Bearer <token>` | Phase 7 |
| **users** | `GET` | `/api/users/:id` | Path `id` (UUID) | Phase 7 |
| **users** | `POST` | `/api/users/:id/follow` | Path `id` (UUID) — Toggle follow/unfollow | Phase 7 |
| **categories** | `GET` | `/api/categories` | Aucun (ou Bearer) | Phase 2 |
| **feed** | `GET` | `/api/feed/top` | Public / Landing hors-connexion | Phase 3 |
| **feed** | `GET` | `/api/feed/recommended` | Authentifié (personnalisé) | Phase 3 |
| **plan** | `GET` | `/api/plans` | Query optionnelle (filtres/pagination) | Phase 3 |
| **plan** | `GET` | `/api/plans/map-search` | Query `?ville=Douala` *(+ lat/lng/cat selon backend)* | Phase 3 |
| **plan** | `GET` | `/api/plans/:id` | Path `id` (UUID) | Phase 4 |
| **plan** | `POST` | `/api/plans` | JSON `{ titre, description, ville, categoryIds: [...] }` | Phase 6 |
| **plan** | `PATCH` | `/api/plans/:id` | Path `id`, JSON `{ "ville": "Yaounde", ... }` | Phase 6 |
| **plan** | `DELETE` | `/api/plans/:id` | Path `id` (UUID) | Phase 6 |
| **interaction** | `POST` | `/api/plans/:Id/favorite` | Path `Id` (UUID) | Phase 4 |
| **interaction** | `POST` | `/api/plans/:Id/boost` | Path `Id` (UUID) | Phase 4 |
| **interaction** | `POST` | `/api/plans/:Id/share` | Path `Id` (UUID) | Phase 4 |
| **signalement** | `POST` | `/api/plans/:Id/report` | Path `Id`, JSON `{ "raison": "CONTENU_INAPPROPRIE", "description": "..." }` | Phase 4 |
| **commentaires** | `GET` | `/api/plans/:planId/comments` | Path `planId` (UUID) *(ne pas envoyer de body)* | Phase 5 |
| **commentaires** | `POST` | `/api/plans/:planId/comments` | Path `planId`, JSON `{ "contenu": "..." }` | Phase 5 |
| **commentaires** | `DELETE` | `/api/plans/:planId/comments/:commentId` | Path `planId`, `commentId` *(ne pas envoyer de body)* | Phase 5 |
| **medias** | `POST` | `/api/upload` | `multipart/form-data` champ `file` | Phase 6 |
| **medias** | `POST` | `/api/upload/delete` | JSON `{ "publicIds": ["planoka/..."] }` | Phase 6 |
| **recherche** | `GET` | `/api/search?q=re` | Query `q` (chaîne de recherche) | Phase 8 |

---

## Phase 0 : Socle Réseau, Variables d'Env, `lib/api.ts` & Cache Unifié

### Objectif
Préparer la configuration d'environnement, fiabiliser l'injection du jeton JWT Clerk dans Axios (même avant hydratation complète de `window.Clerk`), centraliser le switch Mock/API, et compléter tous les modules manquants dans `lib/api.ts`.

### 1. Variables d'Environnement (`.env.local` & `.env.example`)
Mettre à jour `.env.local` :
```ini
# --- URL API Backend ---
# Cible du proxy de développement et URL directe en production :
NEXT_PUBLIC_API_URL=https://planoka-api.vercel.app
# En développement, le navigateur passe par Next.js pour éviter CORS.
# Pour utiliser l'API locale, remplacer par :
# NEXT_PUBLIC_API_URL=http://localhost:3001

# --- Interrupteur Global Mock / Backend ---
# "true" = données mockées locales | "false" = vrais appels API
NEXT_PUBLIC_USE_MOCK=false
```

> **Note Images Next.js (`next.config.ts`) :** `res.cloudinary.com` et `img.clerk.com` sont déjà autorisés dans `images.remotePatterns`. Si le backend retourne des URLs d'avatars ou médias sur un autre domaine, l'ajouter dans `next.config.ts`.

### 2. Passerelle Token Clerk Fiable (`lib/api.ts`)
Actuellement `lib/api.ts` utilise `window.Clerk?.session?.getToken()`. Or, au tout premier rendu client, `window.Clerk` peut ne pas encore être initialisé au moment où TanStack Query lance un `GET` protégé (ex: `/api/feed/recommended` ou `/api/users/me`).

**Solution recommandée :** Ajouter un enregistreur de fonction `getToken` dans `lib/api.ts`, alimenté par `useAuth().getToken` depuis `AuthSync.tsx` :
```typescript
// Dans lib/api.ts
let clerkTokenGetter: (() => Promise<string | null>) | null = null;

export function setClerkTokenGetter(getter: (() => Promise<string | null>) | null) {
  clerkTokenGetter = getter;
}

export const IS_MOCK_MODE = process.env.NEXT_PUBLIC_USE_MOCK === "true";
```
Dans l'intercepteur Axios :
```typescript
apiClient.interceptors.request.use(async (config) => {
  if (typeof window !== "undefined") {
    const token = clerkTokenGetter
      ? await clerkTokenGetter()
      : await window.Clerk?.session?.getToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
```
> **Important — FormData :** Quand on envoie un `FormData` (comme `POST /api/upload`), `apiClient` a par défaut `"Content-Type": "application/json"`. Il faut supprimer ce header pour que le navigateur génère automatiquement `multipart/form-data; boundary=...` (sinon Multer/Fastify/Express côté backend rejettera le fichier !).
```typescript
// Dans l'intercepteur request :
if (config.data instanceof FormData) {
  delete config.headers["Content-Type"];
}
```

### 3. Compléter `lib/api.ts` avec les 21 Endpoints
Voici les groupes à avoir dans `lib/api.ts` :
- `authApi`: `sync: () => apiClient.post("/api/auth/sync")`
- `usersApi`:
  - `getMe: () => apiClient.get("/api/users/me")`
  - `updateMe: (data: UpdateProfilePayload) => apiClient.patch("/api/users/me", data)`
  - ``getById: (id: string) => apiClient.get(`/api/users/${id}`)``
  - ``follow: (id: string) => apiClient.post(`/api/users/${id}/follow`)``
  - `getMyFavorites: () => apiClient.get("/api/users/me/favorites")`
  - `updateInterests: (categoryIds: string[]) => apiClient.post("/api/users/me/interests", { categoryIds })` *(Correction clé `categoryIds`)*
- `categoriesApi`: `getAll: () => apiClient.get("/api/categories")`
- `feedApi`:
  - `getTop: () => apiClient.get("/api/feed/top")`
  - `getRecommended: () => apiClient.get("/api/feed/recommended")`
- `plansApi`:
  - `getAll`, `mapSearch`, `getById`, `create` *(JSON)*, `update`, `delete`, `boost`, `favorite`, `share`, `getComments`, `addComment`, `deleteComment`, `report`
- `uploadApi`:
  - `uploadMedia: (file: File) => ...` *(POST `/api/upload` avec clé `file`)*
  - `deleteMedia: (publicIds: string[]) => apiClient.post("/api/upload/delete", { publicIds })`
- `searchApi`:
  - `search: (q: string) => apiClient.get("/api/search", { params: { q } })`

### 4. Unifier `lib/queryKeys.ts`
`lib/queryKeys.ts` existe déjà. Compléter avec :
```typescript
export const queryKeys = {
  auth: {
    me: ["users", "me"] as const,
    favorites: ["users", "me", "favorites"] as const,
  },
  users: {
    profile: (id: string) => ["users", id] as const,
  },
  categories: {
    all: ["categories"] as const,
  },
  feed: {
    top: ["feed", "top"] as const,
    recommended: ["feed", "recommended"] as const,
  },
  plans: {
    all: (filters?: Record<string, unknown>) => ["plans", "list", filters] as const,
    mapSearch: (params?: Record<string, unknown>) => ["plans", "map-search", params] as const,
    detail: (id: string) => ["plans", "detail", id] as const,
    comments: (planId: string) => ["plans", planId, "comments"] as const,
  },
  search: (query: string) => ["search", query] as const,
};
```

### 5. Vérification Phase 0
- Ouvrir l'app avec `NEXT_PUBLIC_API_URL=https://planoka-api.vercel.app`.
- Vérifier qu'aucune erreur CORS ou de compilation TypeScript (`pnpm type-check`) n'apparaît.

---

## Phase 1 : Authentification Clerk, Synchronisation BD & Profil Courant

### Objectif
Garantir que chaque utilisateur connecté via Clerk existe bien dans la base PostgreSQL de `planoka-api`, charger son vrai profil, et permettre la mise à jour de son profil et de ses centres d'intérêt (onboarding).

### Endpoints Concernés
| Méthode | URL | Auth | Payload (YAML) |
|---|---|---|---|
| `POST` | `/api/auth/sync` | Bearer JWT | Aucun body requis dans le YAML *(ou metadata si prévu par `planoka-api`)* |
| `GET` | `/api/users/me` | Bearer JWT | — |
| `PATCH` | `/api/users/me` | Bearer JWT | `{ "nom": "Stephanie" }` *(+ `ville`, `bio`, `avatar_url`, etc. selon schéma BD)* |
| `POST` | `/api/users/me/interests` | Bearer JWT | `{ "categoryIds": ["0ad088a6-db72-4acd-a7f1-82a309b9a61b"] }` |

> **Point de vigilance Auth Clerk <-> Backend :**  
> Dans `Planoka webclient.yml`, le token d'exemple est un JWT HS256 interne (`{ sub, email, role, nom, type: "admin_session" }`). Assurez-vous que la variable d'environnement `CLERK_SECRET_KEY` / `CLERK_PUBLISHABLE_KEY` / JWKS côté `planoka-api` correspond bien à l'instance Clerk utilisée dans `.env.local` de `planoka-web`, et vérifiez dans `Planoka/planoka-api` si le middleware accepte les JWT standards Clerk (via `getToken()`) sans template personnalisé.

### Fichiers à Modifier
1. **`components/providers/AuthSync.tsx`** *(déjà monté dans `app/[locale]/layout.tsx`)* :
   - Injecter `getToken` dans `setClerkTokenGetter(getToken)` dès le montage.
   - Si `isSignedIn === true` :
     1. Appeler `await authApi.sync()` (une seule fois par session ou à chaque connexion, avec garde anti-double-appel en StrictMode).
     2. Appeler ensuite `await usersApi.getMe()` pour récupérer l'utilisateur BD (avec son vrai `id` UUID interne différent du `clerk_id`).
     3. Hydrater `useStore.setCurrentUser(user)` et alimenter le cache `queryClient.setQueryData(queryKeys.auth.me, user)`.
   - Si `!isSignedIn` : remettre `setCurrentUser(null)` et `queryClient.removeQueries({ queryKey: queryKeys.auth.me })`.

2. **Créer `hooks/useCurrentUser.ts`** :
   - `useCurrentUser()` : `useQuery` sur `queryKeys.auth.me` (enabled si `isSignedIn`).
   - `useUpdateProfile()` : `useMutation` vers `PATCH /api/users/me`, puis invalider `queryKeys.auth.me` et mettre à jour `useStore.setCurrentUser`.
   - `useUpdateInterests()` : `useMutation` vers `POST /api/users/me/interests` avec `{ categoryIds }`, puis invalider `queryKeys.auth.me` et `queryKeys.feed.recommended`.

3. **`app/[locale]/profile/edit/page.tsx`** :
   - Pré-remplir le formulaire depuis `useCurrentUser()` (au lieu des valeurs mockées `"Amadou Diallo"` / bio en dur aux L.21-27).
   - Remplacer le `setTimeout` de `handleSave` (L.40-41) par `updateProfile.mutateAsync(...)` (`PATCH /api/users/me`).
   - Si modification d'avatar via caméra : uploader d'abord via `POST /api/upload` puis envoyer l'URL reçue (ou gérer via Clerk `user.setProfileImage` si l'avatar vient de Clerk).

4. **`components/onboarding/OnboardingClient.tsx` & `components/onboarding/StepCategories.tsx`** :
   - Dans `StepCategories.tsx`, travailler avec les vrais UUIDs de catégories issus de `useCategories()` (Phase 2) tout en gardant la limite min 3 / max 8.
   - Dans `OnboardingClient.tsx` L.45-59 (`handleNext` quand `isLast`), en plus du `localStorage`, appeler :
     - `POST /api/users/me/interests` avec `{ categoryIds: selectedCategories }`
     - `PATCH /api/users/me` avec `{ ville: selectedCity }` (si renseignée).

### Protocole de Test Phase 1
1. Se connecter sur `/fr/sign-in` avec un nouveau compte Clerk.
2. Vérifier dans l'onglet **Network** de Chrome DevTools :
   - `POST /api/auth/sync` -> Status `200` ou `201` avec header `Authorization: Bearer eyJ...`.
   - `GET /api/users/me` -> Status `200`, retourne l'utilisateur créé en base avec son UUID.
3. Aller sur `/fr/profile/edit`, changer le nom en `"Test User"`, enregistrer -> `PATCH /api/users/me` renvoie `200`, le nouveau nom persiste après rechargement `F5`.

---

## Phase 2 : Référentiel des Catégories & Suppression du Mapping `cat-1..8`

### Objectif
Remplacer les identifiants codés en dur (`"cat-1"` à `"cat-8"`) dans toute l'application par les véritables catégories renvoyées par `GET /api/categories`.

### Endpoint Concerné
| Méthode | URL | Auth | Réponse Attendue |
|---|---|---|---|
| `GET` | `/api/categories` | Optionnelle | Liste d'objets catégorie (`id` UUID, `nom_fr`/`nom_en` ou `nom`, `slug`, `icone`, `couleur`) |

### Problème à Résoudre Proprement
Actuellement, **12 fichiers** utilisent `"cat-1".."cat-8"` et des dictionnaires locaux dupliqués (`CATEGORY_META`, `CAT_COLORS`, `categoryMap`):
- `lib/validations/plan.ts` (L.11-20 & 54 : bloque la soumission si `categorie_id` n'est pas dans `"cat-1".."cat-8"`)
- `app/[locale]/plans/page.tsx` (L.22-31)
- `app/[locale]/plans/[id]/page.tsx` (L.38-47)
- `components/plans/PlanCard.tsx` (L.18-28)
- `components/plans/AddPlanForm.tsx` (L.58-67)
- `components/feed/CategoryPills.tsx`
- `components/explore/CategoryFilter.tsx`
- `components/explore/PlanBottomSheet.tsx`
- `components/explore/DiscoverFeed.tsx`
- `components/landing/LandingPageClient.tsx`
- `app/[locale]/profile/page.tsx`
- `app/[locale]/profile/favorites/page.tsx`

### Plan d'Action
1. **Créer `hooks/useCategories.ts`** :
   ```typescript
   export function useCategories() {
     return useQuery({
       queryKey: queryKeys.categories.all,
       queryFn: async () => {
         if (IS_MOCK_MODE) { /* retourner mockCategories */ }
         const { data } = await categoriesApi.getAll();
         return (data.data ?? data) as Category[];
       },
       staleTime: 1000 * 60 * 60 * 24, // 24h : données quasi statiques
     });
   }
   ```
2. **Créer un helper partagé `lib/category-meta.ts`** :
   - Associe un **slug** (`restauration`, `loisirs`, `sorties`, `shopping`, `services`, `sante`, `education`, `sport`) à son icône Lucide et sa couleur par défaut.
   - Permet à `PlanCard`, `PlanBottomSheet`, `plans/[id]/page.tsx`, etc. de retrouver couleur + icône + label depuis `plan.category` (si joint par l'API), ou par recherche de `plan.categorie_id` dans le cache `useCategories()`, avec fallback élégant.
3. **Mettre à jour `CategoryPills.tsx` & `CategoryFilter.tsx`** :
   - Passer de `CATEGORIES` statique à `useCategories()`.
   - Sélectionner par **UUID réel `cat.id`** (ou `slug`, de manière uniforme dans toute l'app — préférer `cat.id` UUID pour correspondre directement aux filtres backend).
4. **Assouplir `lib/validations/plan.ts`** :
   - Remplacer `.refine((val) => VALID_CATEGORY_IDS.includes(val))` par `.min(1, "validation.categoryRequired")` (ou validation UUID) pour accepter les UUIDs réels du backend.

### Protocole de Test Phase 2
- Appeler `GET /api/categories` et vérifier dans `CategoryPills` que les badges affichent les noms, couleurs et icônes corrects, et que le clic sur une catégorie filtre bien avec son UUID réel.

---

## Phase 3 : Feeds (`top` & `recommended`), Liste `/plans` & Recherche Carte

### Objectif
Connecter l'écran d'accueil, la page Explorer (`/plans`), la page Carte (`/search`) et le feed vertical TikTok (`/search/discover`) aux vrais flux backend.

### Endpoints Concernés
| Méthode | URL | Auth | Usage Web |
|---|---|---|---|
| `GET` | `/api/feed/top` | Non (Public) | Landing page (`LandingPageClient.tsx`) + visiteurs non connectés |
| `GET` | `/api/feed/recommended` | Oui (Bearer JWT) | Feed personnalisé pour utilisateur connecté |
| `GET` | `/api/plans` | Optionnelle | Page `/fr/plans` (liste filtrable par catégorie, tri, pagination) |
| `GET` | `/api/plans/map-search?ville=Douala` | Optionnelle | Page Carte `/fr/search` (`ExploreMap.tsx`) |

### Modifications Détailées par Fichier
1. **`hooks/useFeed.ts`** :
   - Utiliser `useAuth()` de Clerk (`isLoaded`, `isSignedIn`).
   - Si `!isLoaded`, attendre (`enabled: isLoaded`).
   - Si `isSignedIn === true` -> `feedApi.getRecommended()` (`queryKey: queryKeys.feed.recommended`).
   - Si `isSignedIn === false` -> `feedApi.getTop()` (`queryKey: queryKeys.feed.top`).
2. **`components/landing/LandingPageClient.tsx`** :
   - Remplacer `getPlansWithDetails()` / `getFeaturedPlans()` (L.44-45) par `useFeed()` (ou `feedApi.getTop()`).
   - Remplacer le `catMap` statique (L.49-58) par le filtrage par ID/slug réel.
3. **`hooks/usePlans.ts`** :
   - Remplacer `const USE_MOCK = true` par `IS_MOCK_MODE`.
   - Utiliser `queryKeys.plans.all(filters)`.
   - Accepter un objet complet de filtres `{ categoryId, ville, search, sort, page, limit }` au lieu d'un simple `categoryId?: string | null`.
   - Prévoir un support `useInfiniteQuery` pour le scroll infini déjà en place dans `app/[locale]/plans/page.tsx` (`IntersectionObserver` avec `loadMoreRef`) si `GET /api/plans` est paginé côté backend.
   - Ajouter `useMapSearchPlans(filters: { ville?: string; categoryId?: string })` pointant sur `GET /api/plans/map-search`.
4. **`app/[locale]/plans/page.tsx`** :
   - Brancher le filtre catégorie (UUID réel), le tri (`recent` / `popular`) et le champ recherche soit côté client sur les plans chargés, soit directement en query params vers `GET /api/plans` / `GET /api/search`.
5. **`app/[locale]/search/page.tsx` & `app/[locale]/search/discover/page.tsx`** :
   - Remplacer `getPlansWithDetails()` par `useMapSearchPlans` (pour `/search` avec la carte Leaflet) et `useFeed` / `usePlans` (pour `/search/discover`).

### Protocole de Test Phase 3
- Déconnecté : aller sur `/fr` -> Network montre `GET /api/feed/top` -> status `200`.
- Connecté : aller sur `/fr/plans` -> `GET /api/plans` (et/ou `/api/feed/recommended`) -> les plans réels s'affichent dans le Masonry.
- Carte `/fr/search` : filtrer par ville `"Douala"` -> `GET /api/plans/map-search?ville=Douala` -> les marqueurs apparaissent sur la carte.

---

## Phase 4 : Fiche Détail d'un Plan, Boost, Favori, Partage & Signalement

### Objectif
Rendre la page `/fr/plans/[id]` et les cartes `PlanCard.tsx` / `DiscoverFeed.tsx` 100% connectées aux actions sociales du backend, avec mise à jour optimiste instantanée et rollback automatique en cas d'erreur réseau.

### Endpoints Concernés
| Méthode | URL | Auth | Payload (YAML) |
|---|---|---|---|
| `GET` | `/api/plans/:id` | Optionnelle | — |
| `POST` | `/api/plans/:Id/boost` | Oui (Bearer JWT) | — (Toggle boost) |
| `POST` | `/api/plans/:Id/favorite` | Oui (Bearer JWT) | — (Toggle favori) |
| `POST` | `/api/plans/:Id/share` | Oui (Bearer JWT)* | — *(Incrémente compteur de partages)* |
| `POST` | `/api/plans/:Id/report` | Oui (Bearer JWT) | `{ "raison": "CONTENU_INAPPROPRIE", "description": "..." }` |

*\*Note : Vérifier dans `Planoka/planoka-api` si `POST /api/plans/:id/share` accepte les requêtes anonymes ou exige un Bearer JWT ; si auth requise, ne l'appeler que si `isSignedIn` tout en laissant le partage natif/WhatsApp/copie de lien fonctionner pour les visiteurs.*

### Adaptations & Corrections Critiques
1. **Unifier les clés de cache dans `hooks/usePlans.ts`** :
   - `usePlan(id)` doit utiliser `queryKeys.plans.detail(id)`.
   - `useBoostPlan()` : implémenter `onMutate` (Optimistic Update sur `queryKeys.plans.detail(id)` ET `queryKeys.plans.all()`), `onError` (rollback + `toast.error`), `onSettled` (invalidation).
   - `useFavoritePlan()` : mettre à jour optimiste de `is_favorited`, synchronisation avec `useStore`, et invalidation de `queryKeys.auth.favorites` et `queryKeys.plans.detail(id)`.
   - Créer `useSharePlan()` et `useReportPlan()`.
2. **Correction Enum Signalement (`types/index.ts` & `lib/api.ts`)** :
   - Dans `Planoka webclient.yml` L.587 : `"raison": "CONTENU_INAPPROPRIE"`.
   - Mettre à jour `ReportReason` dans `types/index.ts` en **MAJUSCULES** (`"SPAM" | "CONTENU_INAPPROPRIE" | "FAUSSE_INFO" | "AUTRE"` — à confirmer avec l'enum Prisma de `planoka-api`).
   - Connecter le bouton **"Signaler"** de `PlanCard.tsx` (actuellement un toast factice L.235) et le menu 3 points (`MoreHorizontal`) de `app/[locale]/plans/[id]/page.tsx` à une modale de signalement (choix raison + champ description -> `POST /api/plans/:id/report`).
3. **Gardes d'authentification UI** :
   - Si un visiteur non connecté clique sur `Booster`, `Favori` ou `Signaler`, afficher un message clair et ouvrir/rediriger vers la connexion Clerk (ou `openSignIn()`) au lieu d'envoyer une requête qui échoue en 401 silencieusement.
4. **Branchement sur `PlanCard.tsx` et `DiscoverFeed.tsx`** :
   - Actuellement `PlanCard.tsx` et `DiscoverFeed.tsx` gèrent `boost` avec un `useState` local sans appel API ! Les relier à `useBoostPlan()` et `useFavoritePlan()`.
   - Sur partage (`handleShare` dans `PlanCard.tsx`, `ShareSheet` dans `plans/[id]/page.tsx`, `DiscoverFeed.tsx`), déclencher `sharePlan.mutate(plan.id)` en parallèle du partage navigateur/copie de lien.

### Protocole de Test Phase 4
- Ouvrir un plan réel `/fr/plans/<uuid>` -> vérifier `GET /api/plans/<uuid>`.
- Cliquer sur **Booster** -> le compteur s'incrémente instantanément, `POST /api/plans/<uuid>/boost` renvoie `200`, recharger `F5` -> le boost reste enregistré.
- Cliquer sur **Favori** -> `POST /api/plans/<uuid>/favorite` renvoie `200`.
- Signaler avec raison `CONTENU_INAPPROPRIE` et description -> `POST /api/plans/<uuid>/report` renvoie `200/201`.

---

## Phase 5 : Espace Commentaires (Lecture, Création, Suppression)

### Objectif
Corriger le bug de `fetch` relatif dans `hooks/useComments.ts`, brancher la suppression de commentaire, et unifier avec `DiscoverCommentsSheet.tsx`.

### Endpoints Concernés
| Méthode | URL | Auth | Payload (YAML) |
|---|---|---|---|
| `GET` | `/api/plans/:planId/comments` | Optionnelle | **Aucun body** *(ignorer le body parasite dans le YAML)* |
| `POST` | `/api/plans/:planId/comments` | Oui (Bearer JWT) | `{ "contenu": "tres beau spot" }` *(+ `parent_id?: string \| null` si réponses imbriquées supportées par le backend)* |
| `DELETE` | `/api/plans/:planId/comments/:commentId` | Oui (Bearer JWT) | **Aucun body** *(ignorer le body parasite dans le YAML)* |

### Fichiers à Modifier
1. **`lib/api.ts`** :
   - Ajouter ``deleteComment: (planId: string, commentId: string) => apiClient.delete(`/api/plans/${planId}/comments/${commentId}`)``.
   - Adapter `addComment` pour n'inclure `parent_id` que s'il est défini (`...(parent_id ? { parent_id } : {})`).
2. **`hooks/useComments.ts`** :
   - **Remplacer** les `fetch('/api/plans/...')` (L.15 et L.57) par `plansApi.getComments(planId)` et `plansApi.addComment(planId, contenu, parent_id)`.
   - Unifier les queryKeys sur `queryKeys.plans.comments(planId)` et invalider `queryKeys.plans.detail(planId)` lors des mutations.
   - Ajouter **`useDeleteComment(planId: string)`** appelant `plansApi.deleteComment(planId, commentId)`.
3. **`app/[locale]/plans/[id]/page.tsx`** :
   - Dans `CommentItem`, afficher le bouton Supprimer (icône poubelle) uniquement si `comment.user_id === currentUser?.id` (vrai ID utilisateur issu de `GET /api/users/me`), et le brancher sur `useDeleteComment(planId)`.
   - Remplacer l'avatar en dur `"https://i.pravatar.cc/150?img=68"` (L.359 & L.752) par l'avatar de `currentUser` / Clerk.
4. **`components/explore/DiscoverCommentsSheet.tsx`** :
   - Remplacer `getCommentsByPlanId(plan.id)` et le state local `newComments` (L.24-63) par `useComments(plan?.id ?? "")` et `useAddComment(plan?.id ?? "")`.

### Protocole de Test Phase 5
- Poster un commentaire -> `POST /api/plans/<planId>/comments` (`201`) -> le commentaire s'affiche avec nom + avatar réels.
- Recharger la page -> `GET /api/plans/<planId>/comments` retourne le commentaire persisté.
- Supprimer son commentaire -> `DELETE /api/plans/<planId>/comments/<commentId>` (`200`) -> disparaît immédiatement et ne revient plus au rechargement.

---

## Phase 6 : Upload Médias Cloudinary & CRUD Complet des Plans

### Objectif
Aligner le formulaire de création (`AddPlanForm.tsx`), la modification et la suppression d'un plan sur le workflow en **2 étapes** validé par `Planoka webclient.yml` (Upload média -> Création/Édition JSON).

### Endpoints Concernés
| Méthode | URL | Auth | Format & Payload Exact (YAML) |
|---|---|---|---|
| `POST` | `/api/upload` | Oui (Bearer JWT) | `multipart/form-data`, clé **`file`** (image ou vidéo) |
| `POST` | `/api/upload/delete` | Oui (Bearer JWT) | JSON `{ "publicIds": ["planoka/q1spxxm8naw7udsqshpg"] }` |
| `POST` | `/api/plans` | Oui (Bearer JWT) | JSON `{ "titre": "...", "description": "...", "ville": "...", "categoryIds": ["uuid"] }` *(+ champs média/géo selon DTO backend)* |
| `PATCH` | `/api/plans/:id` | Oui (Bearer JWT) | JSON partiel `{ "titre"?, "description"?, "ville"?, "categoryIds"?, ... }` |
| `DELETE` | `/api/plans/:id` | Oui (Bearer JWT) | — |

### Attention au Contrat `POST /api/plans` (Écart Majeur Détecté)
Dans le code actuel (`AddPlanForm.tsx` L.283-308 et `lib/api.ts` L.52-55), le frontend envoie un `FormData` avec `categorie_id`, `image`, `video` directement sur `/api/plans`.
Or, dans `Planoka webclient.yml` :
- L'upload se fait à part sur `POST /api/upload` avec la clé **`file`**.
- La création sur `POST /api/plans` se fait en **`application/json`** avec **`categoryIds: string[]`** (tableau d'UUIDs).

> **Action préalable indispensable :** Vérifier dans le dépôt `Planoka/planoka-api` les noms exacts des propriétés optionnelles acceptées par le DTO de `POST /api/plans` pour les médias et la géolocalisation (ex: `image_url` / `video_url` / `media_type` / `public_id` / `medias` / `latitude` / `longitude`). Le YAML fournit le payload minimal obligatoire : `titre`, `description`, `ville`, `categoryIds`.

### Workflow d'Upload & Création dans `AddPlanForm.tsx` / `hooks/useCreatePlan.ts`
1. **Étape 1 (si un fichier image ou vidéo est sélectionné) :**
   - Appeler `uploadApi.uploadMedia(file)` -> `POST /api/upload` avec `FormData` (`formData.append("file", file)`).
   - Récupérer `{ url, publicId, ... }` depuis la réponse API.
   - Conserver `publicId` dans un state local au cas où l'utilisateur supprime le média ou annule avant publication -> appeler `uploadApi.deleteMedia([publicId])` (`POST /api/upload/delete`) pour éviter les fichiers orphelins sur Cloudinary.
2. **Étape 2 (soumission du plan) :**
   - Envoyer un payload **JSON** à `POST /api/plans` :
     ```json
     {
       "titre": "...",
       "description": "...",
       "ville": "Douala",
       "categoryIds": ["<uuid-categorie>"],
       "image_url": "https://res.cloudinary.com/...",
       "media_type": "image",
       "latitude": 4.0511,
       "longitude": 9.7679
     }
     ```
     *(Adapter les clés `image_url` / `video_url` / `media_type` au DTO exact de `planoka-api`.)*
3. **Étape 3 (Édition & Suppression) :**
   - Ajouter `useUpdatePlan(id)` (`PATCH /api/plans/:id`) et `useDeletePlan()` (`DELETE /api/plans/:id`) dans `hooks/usePlans.ts`.
   - Dans `app/[locale]/plans/[id]/page.tsx` et `PlanCard.tsx`, si `plan.user_id === currentUser?.id`, afficher les actions **Modifier** et **Supprimer** dans le menu `MoreHorizontal` / `MoreVertical`.
   - Lors de la suppression d'un plan, invalider `queryKeys.plans.all()`, `queryKeys.feed.top`, `queryKeys.feed.recommended` et rediriger vers `/${locale}/plans`.

### Protocole de Test Phase 6
1. Aller sur `/fr/plans/new`, choisir une image, remplir titre, description, catégorie réelle et ville.
2. Soumettre :
   - Requête 1 : `POST /api/upload` (`multipart/form-data`, champ `file`) -> `200/201`, retourne l'URL Cloudinary + `publicId`.
   - Requête 2 : `POST /api/plans` (`application/json`) -> `201`, retourne le plan avec son `id` UUID.
3. Redirection vers `/fr/plans/<uuid>` : le plan et l'image Cloudinary s'affichent correctement.
4. Tester l'édition de la ville (`PATCH /api/plans/<uuid>`) puis la suppression (`DELETE /api/plans/<uuid>`).

---

## Phase 7 : Profils Publics, Système Follow & Collection Favoris

### Objectif
Connecter la page profil (`/profile`), la modal créateur sur `/plans/[id]`, le bouton Suivre/Ne plus suivre, et la page Favoris (`/profile/favorites`).

### Endpoints Concernés
| Méthode | URL | Auth | Usage Web |
|---|---|---|---|
| `GET` | `/api/users/:id` | Optionnelle* | Modal profil créateur TikTok (`plans/[id]/page.tsx`) + éventuelle page `/users/[id]` |
| `POST` | `/api/users/:id/follow` | Oui (Bearer JWT) | Bouton `Suivre` / `Abonné` (toggle follow/unfollow) |
| `GET` | `/api/users/me/favorites` | Oui (Bearer JWT) | Page `/fr/profile/favorites` + onglet "Sauvegardés" de `/fr/profile` |

*\*Note : Dans `Planoka webclient.yml`, un Bearer token est envoyé sur `GET /api/users/:id` — tester si la route fonctionne aussi sans auth ou uniquement connecté (dans `plans/[id]/page.tsx`, la carte créateur ne s'ouvre déjà que si l'utilisateur est connecté).*

### Modifications Détailées par Fichier
1. **Créer `hooks/useUsers.ts` (ou compléter `hooks/useCurrentUser.ts`)** :
   - `usePublicUser(userId: string | null)` -> `GET /api/users/:id` (`queryKeys.users.profile(userId)`).
   - `useFollowUser()` -> `POST /api/users/:id/follow` avec mise à jour optimiste de `is_following` et `followers_count`, puis invalidation de `queryKeys.users.profile(userId)` et `queryKeys.auth.me`.
   - `useMyFavorites()` -> `GET /api/users/me/favorites` (`queryKeys.auth.favorites`).
2. **`app/[locale]/plans/[id]/page.tsx`** :
   - Brancher le bouton **Suivre** (L.649-663) et la modal profil créateur style TikTok sur `usePublicUser(plan.user_id)` et `useFollowUser()`.
   - Remplacer les stats statiques par les vrais compteurs et la vraie liste de plans/vidéos retournés par `GET /api/users/:id` (ou filtrés via `GET /api/plans?userId=...` si `GET /api/users/:id` ne renvoie pas les plans).
3. **`app/[locale]/profile/page.tsx`** :
   - Remplacer `MOCK_STATS` (L.26), `profileCity = "Douala"`, `profileBio` en dur (L.184-185) et `allPlans.filter(...)` (L.167-176) par :
     - Les infos de `GET /api/users/me` (et/ou `GET /api/users/:id` avec l'UUID de `currentUser.id` pour les stats abonnés/abonnements/publications).
     - Onglet **Posts** : plans créés par l'utilisateur courant.
     - Onglet **Sauvegardés** : résultats de `useMyFavorites()` (`GET /api/users/me/favorites`).
     - Onglet **Aimés** : vérifier s'il existe une route dédiée dans `planoka-api` ou filtrer selon `is_boosted` / masquer si non exposé par l'API.
4. **`app/[locale]/profile/favorites/page.tsx`** :
   - Remplacer `getPlansWithDetails()` + `useStore.favorites` (L.102-115) par `useMyFavorites()` (`GET /api/users/me/favorites`).
   - Pour retirer un favori (`removeWithUndo`), appeler `useFavoritePlan().mutate(plan.id)` (`POST /api/plans/:id/favorite`) au lieu de modifier uniquement le store Zustand local.
   - Conserver l'état vide centré sans scroll (déjà implémenté L.158-196) lorsque l'API retourne `[]`.

### Protocole de Test Phase 7
- Cliquer sur un créateur dans `/fr/plans/<id>` -> `GET /api/users/<creatorId>` -> la modal affiche ses vrais abonnés et ses plans/vidéos.
- Cliquer sur **Suivre** -> `POST /api/users/<creatorId>/follow` (`200`) -> le compteur d'abonnés s'incrémente et persiste après `F5`.
- Aller sur `/fr/profile/favorites` -> `GET /api/users/me/favorites` -> affiche uniquement les vrais favoris enregistrés en BD (ou l'écran vide centré si 0 favori).

---

## Phase 8 : Moteur de Recherche Global (`/api/search`)

### Objectif
Brancher la recherche textuelle en temps réel avec *debounce* sur l'endpoint unifié `GET /api/search?q=...`.

### Endpoint Concerné
| Méthode | URL | Auth | Query Param |
|---|---|---|---|
| `GET` | `/api/search?q=re` | Optionnelle | `q` (mot-clé : titre, ville, description, créateur ou catégorie selon backend) |

### Plan d'Action
1. **Créer `hooks/useDebounce.ts`** (délai recommandé : `350 ms`).
2. **Créer `hooks/useSearch.ts`** :
   ```typescript
   export function useGlobalSearch(query: string) {
     const debounced = useDebounce(query.trim(), 350);

     return useQuery({
       queryKey: queryKeys.search(debounced),
       queryFn: async () => {
         if (IS_MOCK_MODE) { /* filtrage mockPlans */ }
         const { data } = await searchApi.search(debounced);
         return data.data ?? data; // Vérifier format exact : { plans, users } ou Plan[]
       },
       enabled: debounced.length >= 2,
       staleTime: 1000 * 60 * 5,
     });
   }
   ```
3. **Intégrer dans les interfaces de recherche** :
   - **`app/[locale]/plans/page.tsx`** : quand `searchQuery.trim().length >= 2`, utiliser `useGlobalSearch(searchQuery)` au lieu du filtrage purement local en mémoire (qui ne voit que les plans déjà chargés !).
   - **`app/[locale]/search/page.tsx`** : connecter la barre de recherche extensible sur la carte (en combinaison ou complément de `/api/plans/map-search`).
   - **`components/landing/LandingPageClient.tsx`** : connecter la barre de recherche du Hero (redirection vers `/fr/plans?q=...` ou affichage instantané).

### Protocole de Test Phase 8
- Taper `"Douala"` ou `"re"` dans la barre de recherche sur `/fr/plans`.
- Vérifier qu'une seule requête `GET /api/search?q=re` part après 350 ms d'inactivité (pas une requête par frappe).

---

## Phase 9 : Nettoyage Final des Mocks, Résilience & Validation E2E

### Objectif
Éliminer toute dépendance résiduelle aux données mockées en mode production, gérer proprement les cas d'erreur réseau/auth, et valider tous les parcours sur Desktop et Mobile.

### Checklist de Nettoyage des Mocks (`grep` sur `lib/mock-data`)
Vérifier qu'aucun fichier applicatif n'importe `lib/mock-data` sans passer par `if (IS_MOCK_MODE)` :
- [ ] `hooks/usePlans.ts` (supprimer `const USE_MOCK = true`, utiliser `IS_MOCK_MODE`)
- [ ] `hooks/useFeed.ts` (supprimer `const USE_MOCK = true`, utiliser `IS_MOCK_MODE`)
- [ ] `hooks/useComments.ts` (supprimer `const USE_MOCK = true`, utiliser `IS_MOCK_MODE`)
- [ ] `components/plans/AddPlanForm.tsx` (supprimer `const USE_MOCK = true`, utiliser `IS_MOCK_MODE`)
- [ ] `components/landing/LandingPageClient.tsx`
- [ ] `app/[locale]/profile/page.tsx`
- [ ] `app/[locale]/profile/favorites/page.tsx`
- [ ] `app/[locale]/profile/edit/page.tsx`
- [ ] `app/[locale]/search/page.tsx`
- [ ] `app/[locale]/search/discover/page.tsx`
- [ ] `components/explore/DiscoverCommentsSheet.tsx`
- [ ] `store/useStore.ts` (`favorites` persisté en `localStorage` ne doit plus être la source de vérité en mode API ; `notifications` à brancher ultérieurement si une route backend `/api/notifications` existe)

### Résilience, CORS & Sécurité
1. **CORS côté `planoka-api` :** Autoriser `http://localhost:3000` (dev), les previews Vercel et le domaine final (`https://planoka.cm`), avec `Authorization` et `Content-Type` dans `Access-Control-Allow-Headers` et méthodes `GET, POST, PATCH, DELETE, OPTIONS`.
2. **Gestion des erreurs 401/403/429/500 :** Afficher des toasts utilisateur lisibles en français/anglais via `sonner` (jamais de plantage silencieux).
3. **Gestion de l'expiration du token Clerk :** Comme `clerkTokenGetter()` appelle `getToken()` dynamiquement avant chaque requête Axios, Clerk renouvelle automatiquement le JWT s'il a expiré.

---

## Matrice Ordre d'Exécution & Critères de Validation

| Ordre | Phase | Endpoints Clés (`Planoka webclient.yml`) | Fichiers Clés `planoka-web` | Critère de Passage à la Phase Suivante |
|:---:|---|---|---|---|
| **1** | **Phase 0**<br>Socle & API Client | Configuration globale | `.env.local`, `lib/api.ts`, `lib/queryKeys.ts` | `pnpm type-check` = 0 erreur, `IS_MOCK_MODE` centralisé, tous les endpoints déclarés dans `lib/api.ts`. |
| **2** | **Phase 1**<br>Auth & Sync User | `POST /api/auth/sync`<br>`GET/PATCH /api/users/me`<br>`POST /api/users/me/interests` | `components/providers/AuthSync.tsx`, `hooks/useCurrentUser.ts`, `app/[locale]/profile/edit/page.tsx`, `components/onboarding/OnboardingClient.tsx` | Connexion Clerk crée/sync le user en BD, modification profil et intérêts persistés après `F5`. |
| **3** | **Phase 2**<br>Catégories | `GET /api/categories` | `hooks/useCategories.ts`, `lib/category-meta.ts`, `lib/validations/plan.ts`, `CategoryPills.tsx`, `CategoryFilter.tsx` | Zéro ID `"cat-1..8"` bloquant ; toutes les catégories viennent de la BD avec leurs vrais UUIDs. |
| **4** | **Phase 3**<br>Feeds & Liste | `GET /api/feed/top`<br>`GET /api/feed/recommended`<br>`GET /api/plans`<br>`GET /api/plans/map-search` | `hooks/useFeed.ts`, `hooks/usePlans.ts`, `LandingPageClient.tsx`, `app/[locale]/plans/page.tsx`, `app/[locale]/search/page.tsx`, `app/[locale]/search/discover/page.tsx` | Landing déconnectée charge `feed/top`, connecté charge `feed/recommended`, carte affiche les marqueurs réels. |
| **5** | **Phase 4**<br>Détail & Interactions | `GET /api/plans/:id`<br>`POST /api/plans/:Id/boost`<br>`POST /api/plans/:Id/favorite`<br>`POST /api/plans/:Id/share`<br>`POST /api/plans/:Id/report` | `hooks/usePlans.ts`, `app/[locale]/plans/[id]/page.tsx`, `components/plans/PlanCard.tsx`, `components/explore/DiscoverFeed.tsx`, `types/index.ts` | Détail réel chargé, boost/favori/partage optimistes persistés en BD, signalement envoyé avec `raison` en majuscules. |
| **6** | **Phase 5**<br>Commentaires | `GET /api/plans/:planId/comments`<br>`POST /api/plans/:planId/comments`<br>`DELETE /api/plans/:planId/comments/:commentId` | `hooks/useComments.ts`, `app/[locale]/plans/[id]/page.tsx`, `components/explore/DiscoverCommentsSheet.tsx` | Zéro `fetch` relatif restant ; ajout, lecture et suppression fonctionnent et persistent après `F5`. |
| **7** | **Phase 6**<br>Upload & CRUD Plans | `POST /api/upload`<br>`POST /api/upload/delete`<br>`POST /api/plans`<br>`PATCH /api/plans/:id`<br>`DELETE /api/plans/:id` | `components/plans/AddPlanForm.tsx`, `app/[locale]/plans/new/page.tsx`, `hooks/useCreatePlan.ts`, `hooks/usePlans.ts` | Upload Cloudinary (`file`) puis création JSON (`categoryIds`) réussis ; modification & suppression de ses propres plans OK. |
| **8** | **Phase 7**<br>Profils, Follow & Favoris | `GET /api/users/:id`<br>`POST /api/users/:id/follow`<br>`GET /api/users/me/favorites` | `hooks/useUsers.ts`, `app/[locale]/profile/page.tsx`, `app/[locale]/profile/favorites/page.tsx`, `app/[locale]/plans/[id]/page.tsx` | Modal TikTok créateur dynamique, follow/unfollow persisté, page favoris synchronisée avec la BD. |
| **9** | **Phase 8**<br>Recherche Globale | `GET /api/search?q=...` | `hooks/useDebounce.ts`, `hooks/useSearch.ts`, `app/[locale]/plans/page.tsx`, `app/[locale]/search/page.tsx` | Recherche dérebondie (350 ms) retourne plans/résultats réels depuis la BD. |
| **10** | **Phase 9**<br>Validation Finale | Tous | Ensemble du projet | `NEXT_PUBLIC_USE_MOCK=false`, `pnpm type-check`, `pnpm build`, tests complets desktop & mobile sans erreur console/réseau. |

---

*Document mis à jour le 1er Décembre 2026 après audit complet de `Planoka webclient.yml` et du code source `planoka-web`.*
