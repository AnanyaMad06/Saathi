# Safety, limitations and intended use

## What Saathi is

A conversational wellness check-in and caregiver-coordination prototype. It helps a caregiver notice that a patient reported discomfort or asked for help.

## What Saathi is NOT

- **Not a medical device.** No diagnosis of seizures, heart attacks, strokes, or any medical condition.
- **Not an emergency service.** The "emergency dispatch" action is a sandbox: it records an escalation and displays the intended action, and states plainly that **no real emergency service was contacted**.
- **Not a tone/facial analyser.** No probabilistic "attack detector", no inference from voice tone, facial expression or sentiment.
- **Not a source of medical advice.** The conversational agent does not give medication guidance or invent clinical information.

## Deterministic safety engine

`services/api/src/services/safety.service.ts` is independent of the LLM. It matches configured keywords in English, Hindi and Marathi and emits **operational** typed signals:

| Signal | Meaning |
| --- | --- |
| `PATIENT_REQUESTS_HELP` | Patient explicitly asked for help |
| `REPORTS_CONCERNING_SYMPTOM` | Patient described discomfort |
| `CONFUSION_REPORTED` | Patient reported confusion |
| `UNABLE_TO_COMPLETE_CHECKIN` | Patient cannot finish the check-in |
| `NO_RESPONSE` | Empty or missing response |
| `TRANSCRIPTION_UNCERTAIN` | Low-confidence transcription |
| `ROUTINE_CHECKIN_COMPLETE` | Nothing concerning detected |
| `HUMAN_REVIEW_REQUIRED` | Needs a human to review |

`decide()` maps signals to one of: `ROUTINE`, `RETRY`, `ESCALATE`, `HUMAN_REVIEW`. Thresholds are deterministic and configurable in code; they are **not clinically validated**. Human review is always available.

## Escalation state machine

```
SCHEDULED → CHECKIN_DUE → SESSION_STARTED → PATIENT_RESPONDED → ROUTINE_COMPLETED

SESSION_STARTED → CONCERN_REPORTED → ESCALATION_CREATED → CAREGIVER_NOTIFIED
              → ACKNOWLEDGED → RESOLVED

CHECKIN_DUE → NO_RESPONSE → RETRY_SCHEDULED → NO_RESPONSE_CONFIRMED → CAREGIVER_NOTIFIED

CONCERN_REPORTED → IMMEDIATE_PROTOCOL → CAREGIVER_ALERT
                → EMERGENCY_INSTRUCTIONS → HUMAN_ESCALATION (sandbox only)
```

The "emergency instructions" step tells the user to call their local emergency number. It does not contact anyone automatically.

## Location

- Location permission is requested only after the patient has seen an explanation, and is separate from monitoring consent.
- Coordinates are uploaded only by the patient and are readable only by the patient, a linked caregiver, or an admin.
- Every location is stored with capture time, accuracy and consent context, and is labelled `simulated` when it is a demo value.
- The dashboard always shows the capture timestamp and states that a snapshot is historical, never live.
- If permission is denied, no coordinates are invented; the UI shows "location unavailable" and offers a demo location clearly labelled as such.

## Notifications

Notifications use real providers: Resend for email and Twilio for SMS. Every attempt is recorded in the database with the provider result. The dashboard never claims delivery if the provider reports failure. When no keys are configured and `DEMO_MODE=true`, a clearly labelled local fallback is used and nothing is actually sent. Payloads contain event category, patient name, reason, last authorised location and a dashboard link — never transcripts.

## Prompt safety (demo LLM adapter)

- Speaks calmly and concisely.
- Avoids diagnosing, avoids medication advice, avoids false reassurance.
- Follows the configured check-in protocol and explains when it cannot understand.
- Is clearly labelled `[DEMO VOICE]` in every response.

## Required before real-world use

1. Clinical review of signals, thresholds and escalation protocols.
2. Real provider integrations with tested multilingual support.
3. Ver caregiver identity, stronger auth (httpOnly cookies, MFA), and a security audit.
4. Accessibility testing with elderly users.
5. Regulatory assessment (medical device / health data rules).
