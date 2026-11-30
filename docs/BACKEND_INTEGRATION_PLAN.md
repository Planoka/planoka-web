# PLANOKA Web Client — Plan d'Intégration Backend Détaillé

> **Document de Référence & Feuille de Route Technique**  
> **Dépôt API Backend :** [https://github.com/Planoka/planoka-api](https://github.com/Planoka/planoka-api)  
> **Base URL Hébergée :** `https://planoka-api.vercel.app` (ou `http://localhost:3000` en local)  
> **Base URL Web Client :** `http://localhost:3000` (Port de dev Next.js)  
> **Documentation API :** Collection OpenCollection / Bruno (`Planoka_webclient-documentation.html`)

---

## Sommaire

1. [Vue d'Ensemble & Architecture Globale](#1-vue-densemble--architecture-globale)
2. [Phase 0 : Socle Technique, Authentification Clerk & Client API](#phase-0--socle-technique-authentification-clerk--client-api)
3. [Phase 1 : Authentification & Synchronisation Utilisateur](#phase-1--authentification--synchronisation-utilisateur)
4. [Phase 2 : Référentiel des Catégories & Taxonomie](#phase-2--référentiel-des-catégories--taxonomie)
5. [Phase 3 : Flux de Découverte & Feeds (Public & Recommandé)](#phase-3--flux-de-découverte--feeds-public--recommandé)
6. [Phase 4 : Fiche Détail d'un Plan & Interactions Sociales](#phase-4--fiche-détail-dun-plan--interactions-sociales)
7. [Phase 5 : Espace Commentaires](#phase-5--espace-commentaires)
8. [Phase 6 : Gestion des Médias & Création/Édition de Plans](#phase-6--gestion-des-médias--créationédition-de-plans)
9. [Phase 7 : Profils Publics, Follow & Favoris Utilisateur](#phase-7--profils-publics-follow--favoris-utilisateur)
10. [Phase 8 : Moteur de Recherche Global](#phase-8--moteur-de-recherche-global)
11. [Phase 9 : Sécurité, Gestion des Erreurs & Mode Hybride (Mock/Prod)](#phase-9--sécurité-gestion-des-erreurs--mode-hybride-mockprod)
12. [Matrice de Déploiement & Checklist d'Exécution](#matrice-de-déploiement--checklist-déxécution)

---

## 1. Vue d'Ensemble & Architecture Globale

Le backend Planoka est une API REST sécurisée développée en Node.js/NestJS/Express, déployée sur Vercel et également consommée par l'application mobile Planoka (déjà en production ou pré-production). 

Toutes les routes protégées attendent un **Bearer Token JWT** dans le header `Authorization`. Côté client Web (Next.js 15), l'authentification des utilisateurs est assurée par **Clerk**. Un pont de synchronisation (`/api/auth/sync`) permet de lier la session Clerk à la base de données interne Planoka.

```
┌─────────────────────────────────────────────────────────────────┐
│                    PLANOKA WEB (Next.js 15)                     │
│                                                                 │
│   Components (UI) ──► Custom Hooks (TanStack Query)             │
│                              │                                  │
│                              ▼                                  │
│                     Axios API Client (lib/api.ts)                │
│                              │                                  │
│                [Clerk Auth Interceptor: Bearer Token]           │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTP / HTTPS
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                PLANOKA BACKEND (planoka-api)                    │
│           https://planoka-api.vercel.app / local                │
│                                                                 │
│   Auth Guard ◄──► PostgreSQL / Prisma ◄──► Cloudinary (Médias)  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Phase 0 : Socle Technique, Authentification Clerk & Client API

### Objectif
Mettre en place la tuyauterie réseau, le passage automatique du jeton Clerk dans les headers HTTP, et normaliser la gestion des erreurs et des types.

### 1. Variables d'Environnement
Fichier `.env.local` :
```ini
# URL du Backend Planoka
# Pour tester en local contre le serveur local :
# NEXT_PUBLIC_API_URL=http://localhost:3001
# Pour tester directement contre l'API hébergée :
NEXT_PUBLIC_API_URL=https://planoka-api.vercel.app

# Mode bouchonné (Fallback de secours en cas de panne API)
NEXT_PUBLIC_USE_MOCK=false
```

### 2. Client Axios avec Intercepteur Clerk (`lib/api.ts`)
Le client Axios doit automatiquement extraire le token Clerk avant chaque requête :
```typescript
import axios, { AxiosError } from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "https://planoka-api.vercel.app";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

// Injection automatique du JWT Clerk
apiClient.interceptors.request.use(
  async (config) => {
    if (typeof window !== "undefined") {
      try {
        const token = await window.Clerk?.session?.getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch (err) {
        console.warn("Erreur lors de la récupération du token Clerk:", err);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Normalisation des réponses et erreurs
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      console.warn("Session expirée ou non autorisée (401).");
    } else if (error.response?.status === 403) {
      console.warn("Accès refusé (403).");
    } else if (error.response?.status === 429) {
      console.warn("Trop de requêtes (429 Rate Limit).");
    }
    return Promise.reject(error);
  }
);
```

### 3. Hiérarchie des Clés de Cache React Query (`lib/queryKeys.ts`)
Pour éviter les incohérences de cache :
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
    all: (filters?: Record<string, any>) => ["plans", filters] as const,
    detail: (id: string) => ["plans", "detail", id] as const,
    comments: (planId: string) => ["plans", planId, "comments"] as const,
  },
  search: (query: string) => ["search", query] as const,
};
```

---

## Phase 1 : Authentification & Synchronisation Utilisateur

### Objectif
Dès qu'un utilisateur se connecte ou s'inscrit via Clerk sur le web, ses informations doivent être persistées dans la base de données PostgreSQL de l'API Planoka via l'endpoint de synchronisation.

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `POST` | `/api/auth/sync` | Enregistre/Synchronise l'utilisateur Clerk dans la BD | Oui (Bearer JWT) |
| `GET` | `/api/users/me` | Récupère le profil complet de l'utilisateur courant | Oui (Bearer JWT) |
| `PATCH` | `/api/users/me` | Modifie les données du profil (nom, ville...) | Oui (Bearer JWT) |
| `POST` | `/api/users/me/interests` | Met à jour les catégories favorites de l'utilisateur | Oui (Bearer JWT) |

### 1. Synchronisation Automatique : `POST /api/auth/sync`
- **Déclencheur :** Dès que Clerk passe à l'état `isSignedIn === true`.
- **Composant/Hook :** Créer `hooks/useAuthSync.ts` qui s'exécute dans un composant racine (ex: `LayoutShell.tsx` ou `AuthProvider`).
- **Corps de la requête :** En règle générale, le backend extrait le `sub` (Clerk ID) et les métadonnées directement du token JWT ou du body si prévu.
- **Vérification :** L'utilisateur apparaît avec le rôle approprié dans la BD.

### 2. Récupération et Modification du Profil (`/api/users/me`)
- **Payload `PATCH /api/users/me` :**
  ```json
  {
    "nom": "Stephanie",
    "ville": "Douala"
  }
  ```
- **Payload `POST /api/users/me/interests` :**
  ```json
  {
    "categoryIds": [
      "0ad088a6-db72-4acd-a7f1-82a309b9a61b"
    ]
  }
  ```
- **Fichiers à modifier :**
  - `app/[locale]/profile/page.tsx` : Remplacer l'affichage en dur par les données de `GET /api/users/me`.
  - Formulaire de modification de profil : Connecter la mutation `PATCH /api/users/me`.
  - Modal d'onboarding : Connecter `POST /api/users/me/interests`.

---

## Phase 2 : Référentiel des Catégories & Taxonomie

### Objectif
Fournir les catégories réelles (Restauration, Loisirs, Sorties, Shopping, Services, Santé, Éducation, Sport...) issues du backend avec leurs IDs UUID exacts nécessaires à la création de plan et au filtrage.

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `GET` | `/api/categories` | Liste de toutes les catégories | Non (ou Bearer optionnel) |

### Intégration Frontend
1. **Hook `useCategories` :**
   ```typescript
   export function useCategories() {
     return useQuery({
       queryKey: queryKeys.categories.all,
       queryFn: async () => {
         const { data } = await apiClient.get<Category[]>("/api/categories");
         return data;
       },
       staleTime: 1000 * 60 * 60 * 24, // 24h de cache (taxonomie stable)
     });
   }
   ```
2. **Impacts UI :**
   - Remplacer les boutons statiques de la barre de filtres (`app/[locale]/plans/page.tsx` et `components/feed/FeedFilters.tsx`) par les données dynamiques.
   - Fournir les vrais UUIDs de catégories dans le formulaire de création de plan (`categoryIds`).

---

## Phase 3 : Flux de Découverte & Feeds (Public & Recommandé)

### Objectif
Afficher les plans de manière dynamique et optimisée, en gérant le cas "visiteur non connecté" (Landing Feed) et le cas "utilisateur connecté" (Feed Recommandé selon ses intérêts).

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `GET` | `/api/feed/top` | Top des plans pour landing page / hors-connexion | Non |
| `GET` | `/api/feed/recommended` | Feed personnalisé pour utilisateur connecté | Oui (Bearer JWT) |
| `GET` | `/api/plans` | Liste complète filtrable et paginée | Non / Optionnel |
| `GET` | `/api/plans/map-search?ville=Douala` | Recherche de plans par ville/secteur géographique | Non / Optionnel |

### Logique d'Aiguillage dans le Hook `useFeed`
```typescript
export function useFeed() {
  const { isSignedIn } = useAuth();

  return useQuery({
    queryKey: isSignedIn ? queryKeys.feed.recommended : queryKeys.feed.top,
    queryFn: async () => {
      const endpoint = isSignedIn ? "/api/feed/recommended" : "/api/feed/top";
      const { data } = await apiClient.get<Plan[]>(endpoint);
      return data;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
```

### Paramètres de Filtrage (`/api/plans`)
Pour la page `/plans` :
- Paramètres supportés : `?page=1&limit=20&ville=Douala&categorie=...&sort=recent`
- Intégrer `useInfiniteQuery` pour le scroll infini des cartes de plans.

---

## Phase 4 : Fiche Détail d'un Plan & Interactions Sociales

### Objectif
Permettre de consulter un bon plan par son ID UUID, et offrir toutes les interactions temps réel : Booster, Mettre en favori, Partager, Signaler.

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `GET` | `/api/plans/:id` | Détails complets d'un plan | Optionnel |
| `POST` | `/api/plans/:id/boost` | Booster un plan (+1 boost) | Oui (Bearer JWT) |
| `POST` | `/api/plans/:id/favorite` | Ajouter / Retirer des favoris | Oui (Bearer JWT) |
| `POST` | `/api/plans/:id/share` | Incrémente le compteur de partages | Oui (Bearer JWT) |
| `POST` | `/api/plans/:id/report` | Signaler un abus | Oui (Bearer JWT) |

### 1. Optimistic Updates pour Boost & Favoris
Pour une réactivité immédiate sans latence perçue par l'utilisateur, utiliser les mutations optimistes TanStack Query :
```typescript
export function usePlanInteractions(planId: string) {
  const queryClient = useQueryClient();

  // Mutation Boost
  const boostMutation = useMutation({
    mutationFn: () => apiClient.post(`/api/plans/${planId}/boost`),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.plans.detail(planId) });
      const previousPlan = queryClient.getQueryData<Plan>(queryKeys.plans.detail(planId));

      if (previousPlan) {
        queryClient.setQueryData<Plan>(queryKeys.plans.detail(planId), {
          ...previousPlan,
          boosts_count: previousPlan.boosts_count + (previousPlan.is_boosted ? -1 : 1),
          is_boosted: !previousPlan.is_boosted,
        });
      }
      return { previousPlan };
    },
    onError: (err, variables, context) => {
      if (context?.previousPlan) {
        queryClient.setQueryData(queryKeys.plans.detail(planId), context.previousPlan);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(planId) });
    },
  });

  return { boostMutation };
}
```

### 2. Signalement d'un Plan (`POST /api/plans/:id/report`)
- **Corps de la requête :**
  ```json
  {
    "raison": "CONTENU_INAPPROPRIE",
    "description": "Contenu non conforme aux règles de la communauté"
  }
  ```
- **Rattachement UI :** Option "Signaler ce plan" dans le menu à 3 points (`MoreHorizontal`).

---

## Phase 5 : Espace Commentaires

### Objectif
Permettre la consultation, l'ajout et la suppression de commentaires sous chaque plan.

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `GET` | `/api/plans/:planId/comments` | Liste des commentaires du plan | Optionnel |
| `POST` | `/api/plans/:planId/comments` | Ajouter un commentaire | Oui (Bearer JWT) |
| `DELETE` | `/api/plans/:planId/comments/:commentId` | Supprimer son propre commentaire | Oui (Bearer JWT) |

### 1. Payload Création Commentaire
```json
{
  "contenu": "Très beau spot, je recommande vivement !",
  "parent_id": null
}
```
*(Le champ `parent_id` permet les réponses imbriquées si le modèle de données le gère)*.

### 2. Adaptation du Hook `useComments.ts`
- Brancher `useQuery` sur `GET /api/plans/:planId/comments`.
- Brancher `useMutation` pour `POST` et `DELETE`.
- Invalider `queryKeys.plans.comments(planId)` et incrémenter `comments_count` du plan après publication réussie.

---

## Phase 6 : Gestion des Médias & Création/Édition de Plans

### Objectif
Permettre aux utilisateurs certifiés ou inscrits de publier un bon plan avec upload d'image/vidéo, modification et suppression.

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `POST` | `/api/upload` | Upload multipart d'un média (Cloudinary) | Oui (Bearer JWT) |
| `POST` | `/api/upload/delete` | Suppression d'un média par `publicId` | Oui (Bearer JWT) |
| `POST` | `/api/plans` | Création d'un nouveau plan | Oui (Bearer JWT) |
| `PATCH` | `/api/plans/:id` | Modification d'un plan existant | Oui (Bearer JWT) |
| `DELETE` | `/api/plans/:id` | Suppression d'un plan | Oui (Bearer JWT) |

### 1. Étape 1 : Téléversement du Média (`POST /api/upload`)
- **Format :** `multipart/form-data` avec la clé de champ `file`.
- **Réponse attendue du Backend :**
  ```json
  {
    "url": "https://res.cloudinary.com/planoka/image/upload/v12345/planoka/q1spxxm8naw7udsqshpg.jpg",
    "publicId": "planoka/q1spxxm8naw7udsqshpg",
    "resourceType": "image"
  }
  ```

### 2. Étape 2 : Création du Plan (`POST /api/plans`)
- **Corps de la requête JSON :**
  ```json
  {
    "titre": "Randonnée au Mont Cameroun",
    "description": "Une expérience inoubliable avec guide certifié.",
    "ville": "Buea",
    "categoryIds": [
      "0ad088a6-db72-4acd-a7f1-82a309b9a61b"
    ],
    "image_url": "https://res.cloudinary.com/planoka/.../planoka/q1spxxm8naw7udsqshpg.jpg",
    "media_type": "image"
  }
  ```

### 3. Étape 3 : Suppression ou Nettoyage
Si l'utilisateur annule ou supprime son plan :
- Appel à `POST /api/upload/delete` avec `{ "publicIds": ["planoka/q1spxxm8naw7udsqshpg"] }` pour ne pas encombrer le stockage Cloudinary.
- Appel à `DELETE /api/plans/:id`.

---

## Phase 7 : Profils Publics, Follow & Favoris Utilisateur

### Objectif
Afficher les informations publiques d'un créateur (nombre de plans, abonnés, abonnements, grille de publications style TikTok/Instagram), permettre le Follow/Unfollow, et consulter ses propres favoris.

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `GET` | `/api/users/:id` | Profil public du créateur + stats | Optionnel |
| `POST` | `/api/users/:id/follow` | Suivre / Ne plus suivre un utilisateur | Oui (Bearer JWT) |
| `GET` | `/api/users/me/favorites` | Liste des plans sauvegardés par moi-même | Oui (Bearer JWT) |

### Impacts UI :
1. **Modal Créateur TikTok (`app/[locale]/plans/[id]/page.tsx`) :**
   - Utiliser `GET /api/users/:id` pour charger le vrai nombre d'abonnés, biographie et ses plans associés.
   - Le bouton "Suivre" appelle `POST /api/users/:id/follow`.
2. **Page Favoris (`app/[locale]/profile/favorites/page.tsx`) :**
   - Connecter `GET /api/users/me/favorites` au lieu des données de test.
   - En cas de liste vide, le composant `EmptyState` centré existant s'affiche automatiquement.

---

## Phase 8 : Moteur de Recherche Global

### Objectif
Rechercher instantanément des plans, des villes ou des créateurs via la barre de recherche globale.

### Endpoints Concernés
| Méthode | Route | Rôle | Auth Requise |
|---|---|---|---|
| `GET` | `/api/search?q=re` | Recherche textuelle globale | Non / Optionnel |

### Implémentation Optimisée avec Debounce
```typescript
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@/hooks/useDebounce";

export function useSearchPlans(searchQuery: string) {
  const debouncedQuery = useDebounce(searchQuery.trim(), 350);

  return useQuery({
    queryKey: queryKeys.search(debouncedQuery),
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 2) return [];
      const { data } = await apiClient.get(`/api/search?q=${encodeURIComponent(debouncedQuery)}`);
      return data;
    },
    enabled: debouncedQuery.length >= 2,
    staleTime: 1000 * 60 * 5,
  });
}
```

---

## Phase 9 : Sécurité, Gestion des Erreurs & Mode Hybride (Mock/Prod)

### 1. Robustesse Hors-Ligne & Fallback
Pour s'assurer que le développement front et les tests ne soient jamais bloqués en cas de maintenance du backend :
- Conserver `lib/mock-data/` comme repli conditionnel :
  ```typescript
  if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
    return mockPlans;
  }
  ```

### 2. Politiques CORS
Le backend Vercel (`planoka-api.vercel.app`) doit autoriser les origines frontend :
- `http://localhost:3000` (Dev local)
- `https://*.planoka.cm` ou le domaine Vercel de production.
- Headers autorisés : `Content-Type`, `Authorization`, `Accept`.

### 3. Stratégie de Revalidation Next.js (App Router)
Pour les pages servies en Server Components (SSR / ISR) :
- Utiliser `fetch(url, { next: { revalidate: 60 } })` pour les requêtes publiques (ex: `/api/feed/top`).
- Utiliser le client Axios client-side pour toutes les requêtes authentifiées avec le token Clerk de session.

---

## Matrice de Déploiement & Checklist d'Exécution

Voici l'ordre recommandé d'implémentation pour tester et valider chaque fonctionnalité sans rupture de flux :

| Ordre | Module | Endpoints Clés | Fichiers Frontend Clés | Critère d'Acceptation |
|:---:|---|---|---|---|
| **1** | **Client & Clerk** | `/api/auth/sync`, `/api/users/me` | `lib/api.ts`, `hooks/useAuthSync.ts` | Token JWT Clerk transmis, user synchronisé en BD |
| **2** | **Catégories** | `/api/categories` | `hooks/useCategories.ts`, `FeedFilters.tsx` | Catégories réelles affichées avec icônes |
| **3** | **Feed & Plans** | `/api/feed/top`, `/api/feed/recommended` | `hooks/useFeed.ts`, `app/[locale]/plans/page.tsx` | Plans chargés depuis la BD, switch public/recommandé OK |
| **4** | **Détail & Interactions** | `/api/plans/:id`, `/boost`, `/favorite`, `/share` | `app/[locale]/plans/[id]/page.tsx`, `PlanCard.tsx` | Compteurs incrémentés, favoris persistés |
| **5** | **Commentaires** | `/api/plans/:id/comments` (GET, POST, DEL) | `hooks/useComments.ts`, `app/[locale]/plans/[id]/page.tsx` | Ajout et suppression de commentaires en temps réel |
| **6** | **Upload & Médias** | `/api/upload`, `/api/upload/delete` | `lib/api.ts`, `components/plans/MediaUploader.tsx` | Média envoyé sur Cloudinary et URL reçue |
| **7** | **Création de Plan** | `POST /api/plans`, `PATCH`, `DELETE` | `app/[locale]/plans/create/page.tsx` | Nouveau plan créé et immédiatement visible dans le feed |
| **8** | **Profils & Follow** | `/api/users/:id`, `/api/users/:id/follow` | `app/[locale]/profile/page.tsx`, `CreatorModal.tsx` | Fiche créateur style TikTok dynamique, follow fonctionnel |
| **9** | **Recherche** | `/api/search?q=...` | `Navbar.tsx`, `app/[locale]/plans/page.tsx` | Résultats instantanés avec autocomplétion dérebondie |

---

*Document généré le 30 Novembre 2026 pour le projet Planoka Web.*

