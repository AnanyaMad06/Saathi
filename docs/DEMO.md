# Demo mode

Demo mode makes the whole flow testable without external API credentials. It is **visibly labelled**: the web app shows a "Live Demo" badge, fallback voice responses are prefixed `[DEMO VOICE]`, and locations use a "Demo Location" tag. When real API keys are set, the real providers are used automatically and the labels disappear.

## Fictional demo data

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Patient | `meera@example.com` | `Saathi@123` | Meera Kulkarni, Marathi, monitoring on, every 60 min, caregiver linked, simulated location |
| Caregiver | `caregiver@example.com` | `Saathi@123` | Demo Caregiver, assigned to Meera |
| Admin | `admin@example.com` | `Saathi@123` | Administrative access |

Seed with `npx prisma db seed` in `services/api`.

## 60–90 second judge path

1. Open the dashboard landing page.
2. Click a scenario chip, e.g. **Patient reports discomfort** — it signs in as the demo caregiver, runs the scenario against the real backend, and shows the outcome.
3. Click **View in dashboard** → Alerts. The new escalation is there with severity, reason and timestamp.
4. Expand **View last location** to see the historical snapshot (clearly labelled, with capture time).
5. Click **Acknowledge**, add a follow-up note, then **Resolve**.
6. Return to the landing page and try **Emergency sandbox** to see the explicit "no real emergency service contacted" message.

## Scenarios (`POST /api/v1/demo/scenario`)

Each scenario mutates real database state through the same services used by normal endpoints.

| Scenario | What it exercises |
| --- | --- |
| `routine_checkin` | Creates and completes a normal session; no escalation |
| `patient_reports_discomfort` | Concern keyword → deterministic escalation + caregiver notification |
| `patient_requests_help` | Help keyword (Hindi) → escalation |
| `missed_checkin` | Overdue session sweep → `NO_RESPONSE` escalation |
| `caregiver_acknowledges` | Acknowledges a pending escalation and notifies |
| `location_denied` | Records permission denial; no coordinates are invented |
| `voice_unavailable` | Reports demo provider names and text-fallback availability |
| `notification_failure` | States that no real SMS/email is sent in demo mode |
| `emergency_sandbox` | Records a CRITICAL escalation and states no service was contacted |

## What is real vs simulated

| Item | Status |
| --- | --- |
| Auth, RBAC, relationships, schedules, sessions, escalations, location, notifications storage | **Real** (persisted in the database) |
| Safety engine decisions | **Real** deterministic code, not clinically validated |
| Scheduler / missed-check-in detection | **Real** database-backed logic |
| Voice STT / LLM / TTS | **Simulated** scripted demo adapters (`[DEMO VOICE]`) |
| Email / SMS / push delivery | **Simulated** (recorded with provider result; nothing sent) |
| Emergency dispatch | **Sandbox only** — never contacts real services |
| Patient data | **Fictional** |

To activate real providers, set the backend environment variables listed in `.env.example` and implement the corresponding adapters in `src/providers/` behind the existing interfaces. No client bundle contains provider keys.
