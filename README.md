# Saathi

### Multilingual AI Wellness Check-ins & Caregiver Escalation

Saathi is a proactive wellness-monitoring prototype for elderly or vulnerable people. It runs scheduled check-ins, converses in the patient's language, extracts **operational** concern signals, and escalates to trusted caregivers through a deterministic, human-supervised workflow.

> **This is not a medical device.** Saathi does not diagnose seizures, heart attacks, strokes, or any medical condition. It does not analyse voice tone, facial expression, or sentiment. A caregiver always makes the final assessment. Emergency dispatch is a labelled sandbox — no real emergency service is ever contacted.

---

## Problem

Older adults living alone may not report discomfort until it is late. Family caregivers need a gentle, low-friction way to check in and be alerted when something is wrong — without turning everycheck-in into a false alarm or a medical claim.

## Features

- **Patient app (Expo / React Native):** onboarding with consent, large accessible UI, home, one-tap check-in, push-to-talk with text fallback, "I need help", caregiver management, schedule management, history, consent-based location sharing.
- **Caregiver dashboard (Next.js):** responsive console with overview, patient details, alert acknowledgement/resolution with follow-up notes, historical location map (OpenStreetMap) with timestamp and coordinate fallback, activity timeline, and a public demo page with a live scenario picker.
- **Backend (Express + TypeScript):** JWT auth, role enforcement, relationship validation, Prisma persistence, Zod validation, rate limiting, structured logs, audit events, centralized errors.
- **Deterministic safety engine:** typed operational signals → explicit workflow decisions (ROUTINE / RETRY / ESCALATE / HUMAN_REVIEW), separate from the LLM.
- **Database-backed scheduler:** idempotent due-check-in detection, session creation, missed-check-in sweeps and escalation — survives client disconnects.
- **Provider adapters:** replaceable STT / LLM / TTS and notification interfaces. Demo adapters are clearly labelled; real providers activate with credentials.
- **Demo mode:** seeded fictional data (Meera Kulkarni), nine scenarios that exercise real backend state, clearly visible demo badges, simulated location.

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    P[Patient App<br/>Expo / RN]
    C[Caregiver Dashboard<br/>Next.js]
  end

  subgraph Backend["Saathi API (Express + TS)"]
    A[Auth & RBAC]
    S[Safety Engine<br/>deterministic]
    W[Scheduler<br/>DB-backed]
    V[Voice Adapters<br/>STT / LLM / TTS]
    N[Notification Adapters]
    E[Escalation State Machine]
  end

  DB[(PostgreSQL<br/>prod / SQLite local)]

  P -->|JWT| A
  C -->|JWT| A
  P --> V
  V --> S
  S --> E
  W -->|due check-ins| DB
  W --> N
  E --> N
  N --> C
  A --> DB
  E --> DB
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SAFETY.md](docs/SAFETY.md), [docs/DEMO.md](docs/DEMO.md).

## Technology stack

| Layer | Stack |
| --- | --- |
| Mobile | React Native, Expo, Expo Router, TanStack Query, Zustand, Expo Notifications/Location/AV/SecureStore |
| Web | Next.js 14 (App Router), TypeScript, TanStack Query, date-fns, lucide-react |
| API | Node.js, Express, TypeScript, Prisma, Zod, JWT, bcryptjs, pino, express-rate-limit |
| DB | PostgreSQL (production) / SQLite (local development) |
| Voice | Provider interfaces + labelled demo adapters (English, Hindi, Marathi) |

## Quick start

Requirements: Node ≥ 20, npm ≥ 10.

```bash
# 1. Install root + shared, build shared
npm install
cd packages/shared && npm install && npm run build && cd ../..

# 2. Backend
cd services/api
cp .env.example .env 2>/dev/null || true   # .env.example is at repo root
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev                                 # http://localhost:3001

# 3. Caregiver dashboard (new terminal)
cd apps/caregiver
npm install
npm run dev                                 # http://localhost:3000

# 4. Patient app (new terminal)
cd apps/patient
npm install
npm start                                   # scan QR with Expo Go / dev build
```

> Note: a global `PORT` environment variable overrides the backend `.env`. Set `PORT=3001` explicitly if another service already uses it. If Windows reports a broken `file:` symlink for `@saathi/shared`, copy `packages/shared/dist` and `package.json` into `services/api/node_modules/@saathi/shared`.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Patient (Meera Kulkarni, Marathi) | `meera@example.com` | `Saathi@123` |
| Caregiver (Demo Caregiver) | `caregiver@example.com` | `Saathi@123` |
| Admin | `admin@example.com` | `Saathi@123` |

## Environment variables

See [`.env.example`](.env.example) for the full list. Key values:

- `DATABASE_URL` — SQLite locally, PostgreSQL in production
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — set strong values in production
- `CORS_ORIGINS` — comma-separated allowed origins
- `DEMO_MODE` — enables labelled demo providers
- `OPENAI_API_KEY`, `ELEVENLABS_API_KEY` — optional real voice providers (backend only)
- `RESEND_API_KEY` / Twilio vars — optional real notifications (backend only)
- `NEXT_PUBLIC_API_BASE_URL` — dashboard's API URL
- `EXPO_PUBLIC_API_BASE_URL` — mobile app's API URL

Never put real secrets in `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` variables.

## Tests

```bash
cd services/api
npm test                      # 10 node:test unit tests (safety engine)
node test/integration.mjs     # 24 end-to-end HTTP checks (server must be running)

cd ../caregiver && npx tsc --noEmit && npm run build
cd ../patient && npx tsc --noEmit && npx expo export --platform android
```

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Backend: Render (Dockerfile + managed PostgreSQL). Dashboard: Vercel. Mobile: Expo EAS / development build. **No deployment URLs are claimed here** — none were executed in this environment.

## Safety limitations

See [docs/SAFETY.md](docs/SAFETY.md). In short: demo voice is scripted, emergency dispatch is a sandbox, locations are historical and consent-based, and no medical diagnosis is performed.

## Screenshots

Screenshots can be added after running the apps locally. The dashboard is available at `http://localhost:3000` and the patient app via Expo. (No screenshots are embedded here because none were captured in this environment.)

## Future scope

- Real STT/LLM/TTS adapters with multilingual evaluation.
- Verified caregiver identity and invitation flow.
- Clinical review of escalation thresholds before any real-world use.
- Configurable quiet hours and retry policies per patient.
- Accessibility audit with elderly users.
