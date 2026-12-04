/**
 * @saathi/shared - Shared types, schemas and constants.
 * Used by the backend API, caregiver dashboard and patient mobile app.
 */
export const SUPPORTED_LANGUAGES = ["en", "hi", "mr"];
export const LANGUAGE_LABELS = {
    en: "English",
    hi: "हिन्दी (Hindi)",
    mr: "मराठी (Marathi)",
};
/* ============================================================================
   Demo / seed data
   ========================================================================== */
export const DEMO_ACCOUNTS = {
    patient: {
        email: "meera@example.com",
        password: "Saathi@123",
        name: "Meera Kulkarni",
        role: "PATIENT",
        language: "mr",
    },
    caregiver: {
        email: "caregiver@example.com",
        password: "Saathi@123",
        name: "Demo Caregiver",
        role: "CAREGIVER",
    },
    admin: {
        email: "admin@example.com",
        password: "Saathi@123",
        name: "Saathi Admin",
        role: "ADMIN",
    },
};
export const DEMO_PATIENT_NAME = "Meera Kulkarni";
export const DEMO_CAREGIVER_NAME = "Demo Caregiver";
