# Planoka Security Audit & Hardening Report

**Date**: 2026-12-18  
**Scope**: `planoka-api` (NestJS 10 / Prisma / Redis / Cloudinary / Clerk), `planoka-web` (Next.js 16 App Router PWA), `planoka-web-admin` (Next.js 16 Admin Console)  
**Inventory Reference**: [`docs/security-inventory.md`](./security-inventory.md)

---

## Executive Summary

A full security audit and hardening pass was executed across the API, web client, and admin console. Critical and high-severity issues were identified and remediated across broken access control, public data exposure, authentication token separation, client-side middleware/PWA caching, API rate limiting, upload/webhook verification, privacy/account deletion, and browser runtime errors.

> **Environment Note**: In the automated sandbox, `.git/` directory writes and command execution inside `F:\planoka-api` and `F:\planoka-web-admin` were blocked by OS filesystem permissions. Code edits across all three repositories were applied directly, while git branching/commits, `planoka-api` e2e test execution, secret rotation, and history cleanup are listed under **Manual Actions Required**.

---

## Findings & Remediations

| ID | Severity | Area | Redacted Evidence | Fix Applied | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | **Critical** | Exposed API Collection / Secrets (`planoka-web`) | `F:\planoka-web\Planoka webclient.yml` contained exported Bruno request definitions and `[REDACTED]` tokens/endpoints in the repository. | Deleted `Planoka webclient.yml` from `planoka-web` and added `Planoka webclient.yml`, `*.bruno*`, `*documentation*.html` to `.gitignore`. | **FIXED** (git history cleanup: **MANUAL ACTION**) |
| **SEC-02** | **Critical** | Exposed Admin Documentation (`planoka-web-admin`) | `F:\planoka-web-admin\Planoka admin-documentation.html` present in admin repository. | Added `*documentation*.html`, `*.bruno*`, `*.yml.local` to `F:\planoka-web-admin\.gitignore`. File deletion blocked by sandbox permissions. | **MANUAL ACTION** |
| **SEC-03** | **High** | Public Profile Data Exposure (`planoka-api`) | `UsersService.getPublicProfile` selected `role: true` in public user responses, and counted only `ACTIVE` plans even for own profile (`plansCount` mismatch). | Removed `role` from public profile serializer (`users.service.ts`), enforced explicit allowlist DTO fields, and aligned `plansCount` for `isOwnProfile` (`ACTIVE`, `PENDING`, `REJECTED`). | **FIXED** |
| **SEC-04** | **High** | Admin/Moderator Role Separation (`planoka-api`) | `AdminController` applied `@Roles('ADMIN')` at class level without allowing `MODERATOR` on moderation routes or isolating admin-only routes. | Added `@Roles('ADMIN', 'MODERATOR')` specifically on `getMe`, `getReports`, `updateReport`, `getPlans`, and `updatePlan`, keeping user creation/deletion, role assignment, categories, and feed config strictly `@Roles('ADMIN')`. | **FIXED** |
| **SEC-05** | **High** | Admin JWT Secret & Claims Separation (`planoka-api`) | Admin JWTs shared `JWT_SECRET` without `audience`, `issuer`, or `ADMIN_JWT_SECRET` separation; Clerk `verifyToken` lacked `authorizedParties` (`azp`). | Separated `ADMIN_JWT_SECRET` (fallback `JWT_SECRET`), enforced `audience: 'planoka-admin'`, `issuer: 'planoka-api'`, `type === 'admin_session'`, shortened `expiresIn` to `'4h'`, and added `CLERK_AUTHORIZED_PARTIES` check to Clerk JWT verification. | **FIXED** |
| **SEC-06** | **High** | Non-ACTIVE Plan Access & Pagination Scraping (`planoka-api`, `planoka-web`) | `GET /api/plans` allowed `limit=100` from `usePlans` (`limitArg = 100`), causing `400` errors on profile (`"1 Posts"` vs `"POSTS (0)"`), and `MODERATOR` could not inspect non-ACTIVE plans in `findOne`. | Capped `limit` to `1..50` in `PlansService.findAll` and `usePlans.ts`, and allowed `MODERATOR` alongside `ADMIN` and author on non-ACTIVE `findOne`. | **FIXED** |
| **SEC-07** | **High** | Middleware Blocking PWA Manifest & Static Assets (`planoka-web`) | `proxy.ts` matcher (`js(?!on)`) routed `/manifest.json` through `clerkMiddleware` & `intlMiddleware`, causing 3x failed requests and breaking PWA installability. | Explicitly bypassed and excluded `/manifest.json`, `/manifest.webmanifest`, `/sw.js`, `/icons/`, `/images/`, `/favicon.ico`, `/robots.txt`, `/sitemap.xml` from `proxy.ts`. | **FIXED** |
| **SEC-08** | **High** | Service Worker & Client Cache Leakage on Logout (`planoka-web`) | `sw.js` lacked `CLEAR_CACHES` handler and logout did not purge React Query, Zustand, `localStorage`, `sessionStorage`, or CacheStorage. | Updated `sw.js` to skip `authorization`, `range`, and `/api/` requests and handle `CLEAR_CACHES`; created `lib/logout-cleanup.ts` (`clearAllClientCaches`) and wired it into `Navbar.tsx` and `AuthSync.tsx`. | **FIXED** |
| **SEC-09** | **Medium** | Missing Serverless Rate Limiting & Body Size Caps (`planoka-api`) | No route-class Redis rate limiting middleware and no explicit JSON/URL-encoded body size cap in `main.ts`. | Added `RateLimitMiddleware` (`login`, `upload`, `reports`, `comments`, `search`, `events`, `writes`) backed by Redis `incrementWithTtl` and set `1mb` body parser limits in `main.ts`. | **FIXED** |
| **SEC-10** | **Medium** | Error Stack/Detail Leakage & Cache Headers (`planoka-api`) | `HttpExceptionFilter` could expose internal 500 error details in production; authenticated responses lacked `Cache-Control: private, no-store`. | Redacted 500 error details/stacks in `NODE_ENV === 'production'` in `http-exception.filter.ts`; added `Cache-Control: private, no-store` on authenticated responses in `response.interceptor.ts`. | **FIXED** |
| **SEC-11** | **Medium** | Upload Signature Constraints & Webhook Replay (`planoka-api`, `planoka-web`) | `getUploadSignature` only signed `{ folder, timestamp }` without `allowed_formats` or `context`; webhooks lacked Redis idempotency checks; `PlansService.create` did not re-verify uploaded Cloudinary resources. | Bound `allowed_formats` and `context: ownerId=...` in `getUploadSignature` and `uploadDirectToCloudinary`; added `verifyUploadedResource` in `MediaService` called from `PlansService.create`; added Redis replay/idempotency checks (`svix-id` and `cloudinary:webhook:...`) in both webhook controllers. | **FIXED** |
| **SEC-12** | **Medium** | Web Client Security Headers, Source Maps & Image Hosts (`planoka-web`) | Production browser source maps were not explicitly disabled; `remotePatterns` was overly permissive (`**`); `CSP` lacked `frame-ancestors 'none'`. | Set `productionBrowserSourceMaps: false`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, restricted `next/image` `remotePatterns`, and allowed the production Clerk frontend domain in the CSP in `next.config.ts`. | **FIXED** |
| **SEC-13** | **Medium** | Account Deletion & Event Retention (`planoka-api`) | No `DELETE /api/users/me` endpoint for self-service account deletion; no 90-day `UserEvent` retention cleanup. | Added `DELETE /api/users/me` (`UsersService.deleteMyAccount` transactional purge + Redis cleanup) and `DELETE /api/admin/events/cleanup` (`AdminService.cleanupOldEvents`, 90-day retention). | **FIXED** |
| **SEC-14** | **Medium** | Browser `events` 400 Errors & `notifications` Polling Storm (`planoka-web`) | `InstagramPlanPost.tsx` sent `clientEventId: "feed-view:..."` (non-UUID) failing `@IsUUID()` on `CreateEventDto`; `useNotifications.ts` polled every 30s even when tab was hidden. | Generated valid UUID (`crypto.randomUUID()`) for `clientEventId`; updated `useNotifications.ts` to pause polling when `document.visibilityState !== "visible"`, poll every 60s, disable window-focus refetch, and use exponential backoff. | **FIXED** |
| **SEC-15** | **Low** | Missing `.env.example`, Dependabot & CI Security Gates (`planoka-web`, `planoka-api`, `planoka-web-admin`) | `planoka-web` and `planoka-web-admin` lacked `.env.example` and Dependabot; CI workflow lacked `pnpm audit` and `gitleaks`. | Created `.env.example` for `planoka-web` and `planoka-web-admin`, updated `planoka-api/.env.example`, added `.github/dependabot.yml`, and added `pnpm audit --audit-level=high` + `gitleaks/gitleaks-action@v2` to `.github/workflows/ci.yml`. | **FIXED** |

---

## Automated Tests Added

- **Authorization Matrix & Forbidden-Field Contract E2E Suite**: [`F:\planoka-api\test\authorization.e2e-spec.ts`](file:///F:/planoka-api/test/authorization.e2e-spec.ts)
  - Covers unauthenticated / User A / User B / Moderator / Admin access matrix and asserts public responses exclude forbidden fields (`email`, `phone`, `clerkId`, `role`, `pushToken`, etc.).

---

## Residual Risks

1. **Clerk Test Keys in Use**: Clerk is currently configured with development (`pk_test_` / `sk_test_`) keys. Production launch requires a live Clerk instance (`pk_live_` / `sk_live_`).
2. **Git History Exposure**: Prior commits may still contain `Planoka webclient.yml` or `Planoka admin-documentation.html` until git history is rewritten and secrets are rotated.
3. **API E2E Suite Not Executed in Sandbox**: `planoka-api` unit/e2e tests could not be run from the sandbox due to cross-workspace command restrictions.

---

## Manual Actions Checklist

1. **Git Branch & Commits**:
   - In `F:\planoka-web`, `F:\planoka-api`, and `F:\planoka-web-admin`, create/switch to `fix/security-hardening` (`git checkout -b fix/security-hardening`) and commit the hardened changes per phase.
2. **Remove Exported Admin HTML & Clean Git History**:
   - Delete `F:\planoka-web-admin\Planoka admin-documentation.html`.
   - Run `git filter-repo` (on a fresh mirror clone) to purge `Planoka webclient.yml` and `Planoka admin-documentation.html` from git history:
     ```bash
     git filter-repo --invert-paths --path "Planoka webclient.yml" --path "Planoka admin-documentation.html"
     ```
3. **Secret Rotation Checklist (Rotate All Exposed/Shared Credentials)**:
   - [ ] `DATABASE_URL` / `DIRECT_URL` (PostgreSQL / Supabase password)
   - [ ] `REDIS_URL` (Redis password/token)
   - [ ] `JWT_SECRET` and set a distinct `ADMIN_JWT_SECRET`
   - [ ] `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (switch to `pk_live_` / `sk_live_`), and `CLERK_WEBHOOK_SECRET`
   - [ ] Verify the production Clerk frontend domain (for example, `clerk.planoka.app`) is configured in Clerk DNS and allowed by the web app CSP.
   - [ ] `CLOUDINARY_URL` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`
   - [ ] `RESEND_API_KEY`
   - [ ] Admin account passwords (`ADMIN_DEFAULT_PASSWORD` / existing admin users)
4. **Vercel & Third-Party Configuration**:
   - Set `ADMIN_JWT_SECRET`, `CLERK_AUTHORIZED_PARTIES`, and `NODE_ENV=production` in Vercel environment variables for `planoka-api`.
   - Verify Cloudinary Notification URL points to `https://planoka-api.vercel.app/api/webhooks/cloudinary` with valid signing secret.
   - Verify Clerk Webhook endpoint points to `https://planoka-api.vercel.app/api/webhooks/clerk` with the rotated `CLERK_WEBHOOK_SECRET`.
5. **Run API Tests & Build**:
   - In `F:\planoka-api`: run `npm run lint`, `npm run build`, and `npm run test:e2e -- authorization.e2e-spec.ts`.
   - In `F:\planoka-web-admin`: run `pnpm lint`, `pnpm tsc --noEmit`, and `pnpm build`.
