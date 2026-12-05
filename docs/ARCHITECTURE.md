# Architecture

## Monorepo layout

```
saathi/
  apps/caregiver/      Next.js web app: caregiver console + patient view
                       (app/patient is the patient-facing demo)
  services/api/        Express + TypeScript + Prisma API
  packages/shared/     Zod schemas + shared types
  docs/                This documentation
```

Each package installs independently. `packages/shared` compiles to `dist/` and is consumed by the API (and can be consumed by the dashboard).

## Request flow

1. Client authenticates (`POST /api/v1/auth/login`) and stores the JWT in browser localStorage.
2. All data endpoints verify the JWT and role. Caregiver access to a patient is checked against `CaregiverRelationship` with `permissionStatus = GRANTED`.
3. Patient starts a check-in (`POST /api/v1/checkins`). Session state is stored in Postgres/SQLite.
4. Patient submits a transcript (`POST /api/v1/voice/respond`). The API:
   - runs **deterministic** `extractSignals()` on the text,
   - generates an AI response through the real OpenAI adapter when a key is set (labelled demo adapter only as a local fallback),
   - runs `decide()` to choose ROUTINE / RETRY / ESCALATE / HUMAN_REVIEW,
   - persists transcript and signals on the session,
   - creates an `EscalationEvent` and notifies linked caregivers when escalation is required,
   - synthesizes spoken audio through the TTS adapter.
5. Caregiver dashboard reads escalations, acknowledges and resolves them, and views authorized location snapshots.

## Scheduler

`src/services/scheduler.ts` runs an in-process loop every minute (development) and is also triggerable by a hosted cron/worker. It:

- finds enabled schedules with `nextScheduledAt <= now`,
- creates **one** active session per schedule (idempotency check on `SCHEDULED`/`STARTED` sessions),
- advances `nextScheduledAt`,
- dispatches real email/SMS notifications to authorised caregivers when configured,
- sweeps overdue sessions into `MISSED` and creates `NO_RESPONSE` escalations.

The patient view is web-only and requires a deliberate click for every action. No background audio or silent recording exists.

## Safety boundary

The LLM is used only for conversation. All workflow decisions come from `services/safety.service.ts`, a deterministic, testable module with no medical claims. See [SAFETY.md](SAFETY.md).

## Data retention

- Transcripts are stored as trimmed text on the session; audio blobs are not persisted.
- Location snapshots are historical, consent-tagged, and can be revoked (`POST /api/v1/location/revoke`).
- `AuditEvent` records actor, action, resource and timestamp for sensitive operations.

## Known local-environment adaptations

This environment had **no PostgreSQL, no Docker and no admin privileges for symlinks**. Consequently:

- Prisma uses the SQLite provider locally; JSON-ish fields are `String`, enums are validated by Zod. The schema is portable to PostgreSQL (change `provider` and `DATABASE_URL`).
- The `@saathi/shared` workspace symlink was replaced with a copied `dist/` inside `services/api/node_modules` on this Windows machine. On Linux/macOS, npm's `file:` symlink resolves correctly and no copy is needed.
