# Planoka Web & API — Performance Baseline & Budgets (`P1`)

## Target Performance Budgets

| Metric | Budget |
| --- | --- |
| LCP (mobile, Fast 4G + 4x CPU) | `< 2.5s` |
| INP | `< 200ms` |
| CLS | `< 0.1` |
| First-load JS (public pages, gzip) | `< 170 KB` |
| Feed API p95 (warm) | `< 500ms` |

## Observed Baseline (Pre-Optimization)

- **Client build chunks (`.next/static/chunks/`)**: `2.8 MB` total uncompressed across chunks; top JS chunks: `338 KB`, `199 KB`, `146 KB`, `110 KB`, `108 KB`; CSS: `156 KB`.
- **Root causes identified**:
  1. `ClerkProvider` mounted globally in `app/[locale]/layout.tsx` loads Clerk browser/UI scripts on public pages (`/[locale]`, `/[locale]/plans`, `/[locale]/plans/[id]`).
  2. Home feed, categories, and top plans fetched client-side after hydration instead of Server Component prefetch + `HydrationBoundary`.
  3. Cloudinary URLs passed through Next.js default image optimizer (`/_next/image`) with default `deviceSizes` up to `3840px` (double processing).
  4. React Query cache not persisted to IndexedDB across PWA launches.
  5. API public endpoints lack `s-maxage`/`stale-while-revalidate` + ETag/304 headers, and NestJS bootstraps Swagger imports eagerly.

## Instrumentation Added (`P1`)

- **Next.js Bundle Analyzer**: Configured `@next/bundle-analyzer` via `ANALYZE=true pnpm analyze`.
- **API `Server-Timing` header**: Added `Server-Timing: app;dur=<ms>` in `planoka-api/src/common/interceptors/response.interceptor.ts`.
- **Prisma dev query logging**: Added slow-query (`> 50ms`) & query-count logging in `planoka-api/src/prisma/prisma.service.ts` when `NODE_ENV=development`.
