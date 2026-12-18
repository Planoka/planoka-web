# Planoka Security Inventory (Phase 0)

Generated as part of the security audit and hardening pass across `planoka-api`, `planoka-web`, and `planoka-web-admin`.

---

## (a) API Routes Inventory (`planoka-api`, prefix `/api`)

| Method & Path | Auth Requirement | Ownership / Role Rule | Current / Target Returned Fields |
| :--- | :--- | :--- | :--- |
| `GET /api` | Public (`@Public`) | None | Health/welcome string |
| `POST /api/auth/sync` | User (Clerk JWT) | `clerkId` from verified token | User profile (`id`, `nom`, `email`, `avatarUrl`, `role`, `langue`, `theme`, `ville`, `createdAt`, `updatedAt`) |
| `POST /api/webhooks/clerk` | Public (`@Public`) + Svix HMAC + timestamp (±300s) | Verified Svix signature | `{ received: true }` |
| `POST /api/webhooks/cloudinary` | Public (`@Public`) + Cloudinary signature + timestamp | Verified Cloudinary signature | `{ received: true }` |
| `GET /api/users/me` | User (Clerk JWT) | `clerkId` from verified token | Own user profile + `_count` |
| `PATCH /api/users/me` | User (Clerk JWT) | `clerkId` from verified token | Updated own profile |
| `DELETE /api/users/me` *(to add in Phase 7)* | User (Clerk JWT) | `clerkId` from verified token | Account deletion/anonymization confirmation |
| `GET /api/users/me/favorites` | User (Clerk JWT) | Own favorites (`userId === viewer.id`), `ACTIVE` plans | Favorited `ACTIVE` plans + public author fields |
| `POST /api/users/me/interests` | User (Clerk JWT) | `clerkId` from verified token | `{ success: true }` |
| `PATCH /api/users/me/categories/:categoryId/hidden` | User (Clerk JWT) | `clerkId` from verified token | `{ categoryId, hidden }` |
| `POST /api/users/:id/follow` | User (Clerk JWT) | `followerId` from token; cannot follow self | `{ following, message }` |
| `GET /api/users/:id` | Public (`@Public`) | Anyone; **must only expose public allowlisted fields** (no `role`, `email`, `clerkId`, `pushToken`) | Public profile (`id`, `nom`, `avatarUrl`, `ville`, `createdAt`, public `_count`, `isFollowing`, `isOwnProfile`) |
| `GET /api/plans` | Public (`@Public`) | Only `ACTIVE` plans publicly; `userId === viewer.id` only for own `PENDING`/`REJECTED` plans; `limit <= 50` | Paginated public plan list + public author (`id`, `nom`, `avatarUrl`) |
| `GET /api/plans/map-search` | Public (`@Public`) | Only `ACTIVE` plans; `limit <= 50` | Plans with public location & author |
| `POST /api/plans` | User (Clerk JWT) | `userId` from token; forced `status: PENDING` | Created plan |
| `GET /api/plans/:id` | Public (`@Public`) | `ACTIVE` public; non-`ACTIVE` only for author or `ADMIN`/`MODERATOR` | Single plan + viewer state + `viewsCount` |
| `PATCH /api/plans/:id` | User (Clerk JWT) | Owner only (`plan.userId === user.id`) | Updated plan |
| `DELETE /api/plans/:id` | User (Clerk JWT) | Owner only (`plan.userId === user.id`) | `{ success: true }` |
| `POST /api/plans/:planId/comments` | User (Clerk JWT) | `userId` from token; `ACTIVE` plan only | Created comment + public author (`id`, `nom`, `avatarUrl`) |
| `GET /api/plans/:planId/comments` | Public (`@Public`) | Comments on `ACTIVE` plans only | Comment tree + public author (`id`, `nom`, `avatarUrl`) |
| `DELETE /api/plans/:planId/comments/:commentId` | User (Clerk JWT) | Comment owner (`comment.userId === user.id`) or `ADMIN` | `{ success: true }` |
| `POST /api/plans/:id/boost` | User (Clerk JWT) | `userId` from token; `ACTIVE` plan only | `{ boosted: boolean }` |
| `POST /api/plans/:id/favorite` | User (Clerk JWT) | `userId` from token; `ACTIVE` plan only | `{ favorited: boolean }` |
| `POST /api/plans/:id/share` | Public/Optional User | `ACTIVE` plan only | `{ sharesCount }` |
| `POST /api/plans/:id/report` | User (Clerk JWT) | `userId` from token | Created report |
| `GET /api/feed/recommended` | User (Clerk JWT) | Personalized per `user.id`, `ACTIVE` plans only, `limit <= 50` | Plans + `X-Feed-Session-Id` header |
| `GET /api/feed/top` | Public (`@Public`) | `ACTIVE` plans only, no user-specific PII in shared cache | Top 20 weekly plans |
| `GET /api/reels/feed` | User (Clerk JWT) | Personalized per `user.id`, `ACTIVE` plans only, `limit <= 12` | `{ sessionId, page, items }` |
| `POST /api/reels/events` | User (Clerk JWT) | `userId` from token | Recorded event |
| `POST /api/events` | User (Clerk JWT) | `userId` from token | Recorded event |
| `GET /api/search` | Public (`@Public`) | `ACTIVE` plans + public user fields (`id`, `nom`, `avatarUrl`) | `{ users, plans, cities, categories }` |
| `GET /api/categories` | Public (`@Public`) | Public catalog | List of categories |
| `GET /api/notifications` | User (Clerk JWT) | Own notifications (`user.id`) | `{ items, unreadCount, total }` |
| `PATCH /api/notifications/read-all` | User (Clerk JWT) | Own notifications (`user.id`) | `{ success, unreadCount }` |
| `PATCH /api/notifications/:id/read` | User (Clerk JWT) | Own notification (`user.id`) | `{ success, unreadCount }` |
| `POST /api/upload` | User (Clerk JWT) | Uploaded to `planoka/${userId}` | Media metadata |
| `POST /api/upload/signature` | User (Clerk JWT) | Signed for `folder: planoka/${userId}` | Signed Cloudinary params |
| `POST /api/upload/delete` | User (Clerk JWT) | Enforces `publicId.startsWith("planoka/${userId}/")` | `{ deleted }` |
| `POST /api/admin/login` | Public (`@Public`) + Rate Limit | Email + bcrypt password + `role === ADMIN` | `{ accessToken, user }` (admin session JWT) |
| `GET /api/admin/me` | `ADMIN` (`RolesGuard`) | Admin JWT (`admin_session`) | Admin profile |
| `GET/POST/PATCH/DELETE /api/admin/users*` | `ADMIN` (`RolesGuard`) | Admin only; self-demotion/self-delete blocked | User management |
| `GET/PATCH/DELETE /api/admin/plans*` | `ADMIN` (`RolesGuard`) | Admin/Moderator moderation | Plan moderation |
| `GET/PATCH /api/admin/reports*` | `ADMIN` (`RolesGuard`) | Admin/Moderator moderation | Report moderation |
| `POST/PATCH/DELETE /api/admin/categories*` | `ADMIN` (`RolesGuard`) | Admin only | Category CRUD |
| `GET /api/admin/stats*` & `GET /api/admin/logs` | `ADMIN` (`RolesGuard`) | Admin only | Aggregated analytics & audit logs |
| `GET/PATCH /api/admin/feed/config` & `POST /api/admin/feed/refresh` | `ADMIN` (`RolesGuard`) | Admin only | Feed configuration & cache invalidation |

---

## (b) Next.js Middleware & Protected Pages (`planoka-web`)

- **Middleware file**: `F:\planoka-web\proxy.ts` (`clerkMiddleware` + `next-intl/middleware`).
- **Protected routes**: `/:locale/plans/new(.*)`, `/:locale/plans/:id/edit(.*)`, `/:locale/profile(.*)`, `/:locale/notifications(.*)`, `/:locale/onboarding(.*)`.
- **API Proxy**: `F:\planoka-web\app\api\[...path]\route.ts` forwards `/api/*` server-to-server using Clerk's `HttpOnly` `__session` cookie (`await auth()`) + CSRF `Origin`/`Referer` check.
- **Matcher**: Excludes `_next` and static extensions; **must explicitly exclude** `manifest.json`, `manifest.webmanifest`, `sw.js`, `icons/*`, `images/*`, `favicon.ico`, `robots.txt`, `sitemap.xml` so PWA installability never hits auth redirects.

---

## (c) Client-Side Storage

- **Cookies**: Clerk `HttpOnly` `__session` cookie (web); `planoka_admin_token` `HttpOnly` cookie (admin).
- **`localStorage`**:
  - `planoka-storage` (Zustand persisted state: `currentUser`, `favorites`, `feedFilters`, `feedView`, `selectedCategory`) — **must be cleared on sign-out**.
  - `planoka:search:recent` (recent search queries) — **must be cleared on sign-out**.
  - `planoka-onboarding` (selected interests/city/budget) — **must be cleared on sign-out**.
  - `planoka_pwa_dismissed_v1` (non-PII banner dismissal flag).
  - `planoka_cookie_consent_v1` (cookie consent preference).
- **`sessionStorage`**:
  - `planoka_feed_session_id`, `planoka_reels_session_id`, `planoka_splash_shown` — **feed/reels session IDs must be cleared on sign-out**.
- **Service Worker (`public/sw.js`)**: Currently network-only passthrough (`fetch(event.request)`). On sign-out, client must also purge any CacheStorage entries (`caches.keys()`).

---

## (d) Environment Variables

- **Server-only (`planoka-api`)**: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `ADMIN_JWT_SECRET` (separate secret to enforce), `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `CLOUDINARY_URL` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`, `CORS_ORIGINS`, `NODE_ENV`.
- **Server-only (`planoka-web` / `planoka-web-admin`)**: `CLERK_SECRET_KEY`, `PLANOKA_API_URL`.
- **Public (`NEXT_PUBLIC_*`)**: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_USE_MOCK`. No secrets in `NEXT_PUBLIC_*`.

---

## (e) Webhooks & Third-Party Integrations

1. **Clerk Auth & Svix Webhooks**: `/api/webhooks/clerk` (`svix-id`, `svix-timestamp` ±300s, `svix-signature` HMAC-SHA256 `timingSafeEqual`).
2. **Cloudinary Media & Webhooks**: Direct signed upload (`POST /api/upload/signature`, folder `planoka/${userId}`) + `/api/webhooks/cloudinary` (`x-cld-signature`, `x-cld-timestamp`).
3. **Resend**: Transactional email notifications in `NotificationsService.sendEmail`.
4. **Expo Push API**: Mobile push notifications (`exp.host/--/api/v2/push/send`).
5. **OpenStreetMap / Leaflet**: Map tiles & interactive pin picker.
