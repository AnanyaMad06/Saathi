# Saathi

### Multilingual AI Wellness Check-ins & Caregiver Escalation

Saathi is a proactive wellness-monitoring prototype for elderly or vulnerable people. It runs scheduled check-ins, converses in the patient's language, extracts **operational** concern signals, and escalates to trusted caregivers through a deterministic, human-supervised workflow.

> **Not a medical device.** Saathi does not diagnose any condition and does not contact emergency services. The SOS action creates a caregiver alert and tells the user to call their local emergency number.

## What this version is

- **Web only.** One Next.js application with two views: **caregiver console** and **patient view**. There is no Android app.
- **Real provider code.** Voice (OpenAI Whisper / Chat / TTS, ElevenLabs) and notifications (Resend email, Twilio SMS) make actual HTTPS calls when their keys are set on the backend. No keys are exposed in the browser.
- **Labelled local fallback.** If no keys are set and `DEMO_MODE=true`, the backend uses explicitly marked demo adapters (`[DEMO VOICE]`) so the app is still testable. Set `DEMO_MODE=false` to require real providers.

## Features

- **Patient view (`/patient`):** start check-in, type a response, "I need help" (SOS), share a labelled demo location, action history.
- **Caregiver console:** landing page with 9 live scenario buttons, overview stats, patient list and details, alerts with acknowledge/resolve and follow-up notes, historical location map (OpenStreetMap) with timestamp, activity timeline.
- **Backend:** JWT auth, role checks, relationship validation, Prisma persistence, Zod validation, rate limiting, structured logs, audit events.
- **Deterministic safety engine:** English/Hindi/Marathi signal extraction → ROUTINE / RETRY / ESCALATE / HUMAN_REVIEW.
- **DB-backed scheduler:** idempotent due-check-ins, missed-check-in sweeps, escalation.
- **Real escalation delivery:** email/SMS to authorised caregivers with patient name, reason, timestamp, dashboard link and last authorised location.

## Quick start

```bash
# Shared package
cd packages/shared && npm install && npm run build && cd ../..

# Backend — start the local PostgreSQL-compatible server first (new terminal)
cd services/api
npm install
node scripts/pg-dev-server.mjs   # PGlite PostgreSQL on port 5432 (leave running)
# then, in another terminal:
npx prisma migrate dev && npx prisma db seed
PORT=3001 npm run dev        # http://localhost:3001

# Web app (new terminal)
cd apps/caregiver
npm install
npm run dev                  # http://localhost:3000
```

Open `http://localhost:3000` → **Patient view** or **Caregiver view**.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Patient (Meera Kulkarni) | `meera@example.com` | `Saathi@123` |
| Caregiver | `caregiver@example.com` | `Saathi@123` |
| Admin | `admin@example.com` | `Saathi@123` |

Caregivers can set a phone number for SMS with `PATCH /api/v1/auth/me { "phone": "+91..." }`.

## Environment

See `.env.example`. Backend-only secrets: `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `RESEND_API_KEY`, `FROM_EMAIL`, Twilio variables, JWT secrets. Public value for the web app: `NEXT_PUBLIC_API_BASE_URL`. Never put secrets in `NEXT_PUBLIC_*`.

## Tests (all executed)

```bash
cd services/api && npm test                 # 10 unit tests
cd services/api && node test/integration.mjs  # 24 HTTP integration checks (server running)
cd apps/caregiver && npx tsc --noEmit && npm run build
```

## Deployment

Your teammate handles this. See `docs/DEPLOYMENT.md`. Backend: Render + managed PostgreSQL (the Prisma schema is already PostgreSQL — only `DATABASE_URL` needs changing). Web: Vercel. **No deployment URL is claimed.**

## Docs

`docs/ARCHITECTURE.md`, `docs/SAFETY.md`, `docs/DEPLOYMENT.md`, `docs/DEMO.md`, `docs/ER_DIAGRAM.md`.
