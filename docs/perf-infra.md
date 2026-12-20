# Planoka Infrastructure & Serverless Optimization Guide (`P2`)

## 1. Co-locating Compute, Database, and Redis Close to Cameroon

Users in Douala / Yaoundé connect over mobile 3G/4G networks. Keeping Vercel Functions, PostgreSQL, and Redis in the **same region** eliminates cross-continent DB round-trips during SSR and API calls.

- **Recommended primary region**: Europe West (`cdg1` Paris or `fra1` Frankfurt) — lowest RTT to Cameroon via WACS/ACE submarine cables and supported by Vercel, Neon/Supabase Postgres, and Upstash Redis.
- **Alternative to benchmark**: Cape Town (`cpt1` / `af-south-1`) if your Postgres and Redis providers both offer Cape Town nodes; avoid splitting API in Europe and DB in US-East.
- **Vercel Settings (`planoka-web` & `planoka-api`)**:
  - *Project Settings → Functions → Function Region*: set to `Paris, France (cdg1)` or `Frankfurt, Germany (fra1)` matching your Postgres & Redis region.
  - *Project Settings → Functions → Fluid Compute*: **Enable** Fluid Compute to reuse warm instances and reduce cold-start overhead on `planoka-api` and `planoka-web`.

## 2. Speed Insights & Real-User Monitoring

- In Vercel Dashboard for `planoka-web`: *Speed Insights → Enable* (and install `@vercel/speed-insights` if desired) to track real mobile LCP, INP, and CLS in Cameroon.

## 3. Database Connection Pooling (Serverless)

- Use the pooled connection URL (`DATABASE_URL` with `?pgbouncer=true&connection_limit=1` or provider pooler) for runtime queries and `DIRECT_URL` only for Prisma migrations.
- `planoka-api/src/prisma/prisma.service.ts` uses a `globalThis.__planokaPrisma` singleton and connects lazily on the first query.

## 4. Lean NestJS Serverless Bootstrap

- `planoka-api/src/main.ts` dynamically imports `@nestjs/swagger` **only** when `NODE_ENV !== 'production'`, avoiding Swagger metadata reflection and schema generation on production cold starts.
