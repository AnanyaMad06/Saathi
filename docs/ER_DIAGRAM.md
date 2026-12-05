# Saathi — Entity Relationship Diagram (simple)

## The big picture

```
                 ┌──────────────┐
                 │    USER      │  (PATIENT | CAREGIVER | ADMIN)
                 └──────┬───────┘
        ┌───────────────┼───────────────┬──────────────┬───────────────┐
        ▼               ▼               ▼              ▼               ▼
  PATIENT_PROFILE  CAREGIVER_PROFILE  SCHEDULE     SESSION        LOCATION
        │               │               │              │               │
        │         CAREGIVER_RELATIONSHIP│              │               │
        │          (links patient       │              ▼               │
        │           & caregiver)        │         ESCALATION        ───┘
        │                               │              │
        └───────────────┬───────────────┴──────────────┴───────────────┐
                        ▼                                              ▼
                  NOTIFICATION                                    AUDIT_EVENT
```

## Mermaid diagram (renders on GitHub)

```mermaid
erDiagram
    USER ||--o| PATIENT_PROFILE : "has profile"
    USER ||--o| CAREGIVER_PROFILE : "has profile"

    USER ||--o{ CAREGIVER_RELATIONSHIP : "as patient"
    USER ||--o{ CAREGIVER_RELATIONSHIP : "as caregiver"

    USER ||--o{ CHECK_IN_SCHEDULE : "owns"
    USER ||--o{ CHECK_IN_SESSION : "has"
    USER ||--o{ ESCALATION_EVENT : "patient in"
    USER ||--o{ ESCALATION_EVENT : "acknowledges"
    USER ||--o{ LOCATION_SNAPSHOT : "shares"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ AUDIT_EVENT : "performs"

    CHECK_IN_SCHEDULE ||--o{ CHECK_IN_SESSION : "generates"
    CHECK_IN_SESSION ||--o| ESCALATION_EVENT : "may trigger"

    USER {
        string id PK
        string name
        string email UK
        string passwordHash "never plaintext"
        string role "PATIENT | CAREGIVER | ADMIN"
        string status
    }
    PATIENT_PROFILE {
        string userId FK
        string preferredLanguage "en | hi | mr"
        string timeZone
        boolean monitoringEnabled
        string consentStatus
        int checkInIntervalMinutes
    }
    CAREGIVER_PROFILE {
        string userId FK
        string organization
    }
    CAREGIVER_RELATIONSHIP {
        string id PK
        string patientId FK
        string caregiverId FK
        string relationship
        string permissionStatus
        string verificationStatus
    }
    CHECK_IN_SCHEDULE {
        string id PK
        string patientId FK
        int frequencyMinutes
        string preferredLocalTime
        string timeZone
        boolean enabled
        datetime nextScheduledAt
    }
    CHECK_IN_SESSION {
        string id PK
        string patientId FK
        string scheduleId FK
        datetime scheduledAt
        datetime startedAt
        datetime completedAt
        string status
        string outcome
        string language
    }
    ESCALATION_EVENT {
        string id PK
        string patientId FK
        string sessionId FK
        string triggerCategory
        string severity
        string status
        datetime acknowledgedAt
        string resolutionDetails
    }
    LOCATION_SNAPSHOT {
        string id PK
        string patientId FK
        float latitude
        float longitude
        float accuracy
        datetime capturedAt
        boolean simulated
    }
    NOTIFICATION {
        string id PK
        string recipientId FK
        string event
        string channel
        string status
        datetime sentAt
    }
    AUDIT_EVENT {
        string id PK
        string actorId FK
        string action
        string resource
        datetime timestamp
    }
```

## Plain-English reading

1. **USER** is the centre. One user has one profile — either a **PatientProfile** or a **CaregiverProfile**.
2. A **CaregiverRelationship** connects two users: the patient and their caregiver. This is how access is authorised.
3. Each patient can have several **CheckInSchedules**; each schedule produces **CheckInSessions** over time.
4. A **CheckInSession** may create **one EscalationEvent** if a concerning signal is found.
5. An escalation belongs to a patient and can be acknowledged by a caregiver (also a USER).
6. **LocationSnapshots** are uploaded by the patient and read by authorised caregivers.
7. **Notifications** go to a recipient (USER); **AuditEvents** record who did what.

## Notes

- `scheduleId` on `CheckInSession` is stored as a plain field (logical link), not a strict Prisma foreign key.
- In the local SQLite build, enums and JSON-like fields are stored as strings and validated with Zod. The diagram shows their intended meaning.
- Source of truth: `services/api/prisma/schema.prisma`.
