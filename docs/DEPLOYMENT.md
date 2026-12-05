# Deployment

No deployment was executed in this environment (no authenticated hosting credentials and no Docker daemon). Everything below is prepared; the manual steps are explicit.

## Backend — Render

1. Create a managed PostgreSQL database on Render.
2. Create a Web Service from the repository:
   - Runtime: **Docker**
   - Dockerfile path: `services/api/Dockerfile`
   - Docker build context: repository root (`.`)
   - Health check path: `/api/v1/health`
3. Set environment variables: `NODE_ENV=production`, `PORT=10000`, `DATABASE_URL` (from the managed DB), strong `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`, `CORS_ORIGINS` (your Vercel domain), `DEMO_MODE=true`.
4. **PostgreSQL schema change required before building:**
   In `services/api/prisma/schema.prisma`, change
   `provider = "sqlite"` → `provider = "postgresql"`.
   The models/relations are portable; the JSON-ish `String` fields can optionally be changed back to `Json`, and validated string enums can optionally be restored to Prisma enums. Then run `npx prisma migrate dev --name postgres_init` locally against your DB to generate the PostgreSQL migration, and commit it.
5. The Docker `CMD` runs `prisma migrate deploy` then starts the API. Seed production demo data manually with `npx prisma db seed` if desired.

Alternative (no Docker): Render Native Node environment with build command
`cd packages/shared && npm install && npx tsc && cd ../../services/api && npm install && npx prisma generate && npm run build`
and start command `cd services/api && node dist/src/index.js`.

## Caregiver dashboard — Vercel

1. Import `apps/caregiver` as a Next.js project (root directory set to `apps/caregiver`).
2. Set `NEXT_PUBLIC_API_BASE_URL` to your Render API URL, e.g. `https://saathi-api.onrender.com`. Set `NEXT_PUBLIC_DEMO_MODE=true` for the judge demo.
3. `npm run build` must succeed locally first (it does). `vercel.json` is included.
4. The public link should point here (or to a dedicated landing route). Do not publish a link until the deploy succeeds.

## No mobile app

This version is **web only**. The patient experience lives at `/patient` inside the same Next.js application, so one deployed URL serves both roles. There is no Android build, no Expo account and no EAS configuration to maintain.

## Secrets

- Copy `.env.example` to `.env` for the API and fill values. Never commit real secrets.
- Provider keys (`OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `RESEND_API_KEY`, Twilio) must exist **only on the backend**.
- Public client variables are prefixed `NEXT_PUBLIC_` and must never contain secrets.

## Health checks

- `GET /api/v1/health` — liveness
- `GET /api/v1/ready` — database connectivity

## Verification checklist before going live

- [ ] `npm test` (unit) passes
- [ ] `node test/integration.mjs` passes against the deployed API
- [ ] Web app `npm run build` passes
- [ ] CORS allows the web app origin
- [ ] JWT secrets are strong and unique
- [ ] Real providers configured or demo mode clearly labelled
