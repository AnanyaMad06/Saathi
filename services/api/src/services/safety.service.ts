/**
 * Deterministic safety engine.
 *
 * These are OPERATIONAL signals only - NOT medical diagnoses. The engine does
 * not examine voice tone, facial expression, or claim to detect any medical
 * condition. It evaluates configured escalation rules against conversational
 * transcripts and session state.
 */
import type { LanguageCode, SafetySignal, Severity, TriggerCategory } from "@saathi/shared";

export type SignalMatch = {
  type: SafetySignal["type"];
  severity: Severity;
  evidence: string;
};

/** Keyword triggers per language. Case-insensitive substring matching. */
const HELP_KEYWORDS: Record<LanguageCode, string[]> = {
  en: ["help", "emergency", "assistance", "call", "ambulance", "doctor", "nurse"],
  hi: ["मदद", "मदद चाहिए", "सहायता", "एम्बुलेंस", "डॉक्टर", "बिमारी"],
  mr: ["मदत", "मदत हवा", "सहाय्य", "डॉक्टर", "अmbulans", "वैद्य"],
};

const CONCERN_KEYWORDS: Record<LanguageCode, string[]> = {
  en: ["chest pain", "pain", "hurt", "breath", "breathing", "dizzy", "faint", "fall", "falling", "unwell", "sick"],
  hi: ["दर्द", "सीने", "सांस", "चक्कर", "बेहोश", "गिर", "बेकार", "बीमार"],
  mr: ["दुखते", "सीने", "श्वास", "चक्कर", "पडणे", "अस्वस्थ", "रुग्ण"],
};

const CONFUSION_KEYWORDS: Record<LanguageCode, string[]> = {
  en: ["confused", "don't know", "do not know", "where am i", "what day", "forgot", "memory"],
  hi: ["संझा", "नहीं पता", "नहीं जानता", "कहां", "भूल", "याद"],
  mr: ["संकोच", "माहित नाही", "कोठे", "विसरलें", "आठवण"],
};

const UNABLE_KEYWORDS: Record<LanguageCode, string[]> = {
  en: ["can't", "cannot", "unable", "too tired", "exhausted", "no energy"],
  hi: ["नहीं कर सकता", "असमर्थ", "थका", "ऊर्जा"],
  mr: ["करी शकत नाही", "असमर्थ", "थकलेलं"],
};

function containsAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((k) => lower.includes(k.toLowerCase()));
}

function mapCategoryToSignal(category: TriggerCategory): SafetySignal["type"] {
  switch (category) {
    case "HELP_REQUESTED": return "PATIENT_REQUESTS_HELP";
    case "CONCERNING_SYMPTOM": return "REPORTS_CONCERNING_SYMPTOM";
    case "CONFUSION": return "CONFUSION_REPORTED";
    case "UNABLE_TO_COMPLETE": return "UNABLE_TO_COMPLETE_CHECKIN";
    default: return "HUMAN_REVIEW_REQUIRED";
  }
}

export function extractSignals(
  transcript: string,
  language: LanguageCode = "en"
): SafetySignal[] {
  if (!transcript || transcript.trim().length === 0) {
    return [{ type: "NO_RESPONSE", severity: "MEDIUM" as Severity, evidence: "empty transcript" }];
  }

  const t = transcript.trim();
  const signals: SafetySignal[] = [];

  if (containsAny(t, HELP_KEYWORDS[language] ?? HELP_KEYWORDS.en)) {
    signals.push({ type: "PATIENT_REQUESTS_HELP", severity: "HIGH" as Severity, evidence: "help keyword detected" });
  }
  if (containsAny(t, CONCERN_KEYWORDS[language] ?? CONCERN_KEYWORDS.en)) {
    signals.push({ type: "REPORTS_CONCERNING_SYMPTOM", severity: "HIGH" as Severity, evidence: "concern keyword detected" });
  }
  if (containsAny(t, CONFUSION_KEYWORDS[language] ?? CONFUSION_KEYWORDS.en)) {
    signals.push({ type: "CONFUSION_REPORTED", severity: "MEDIUM" as Severity, evidence: "confusion keyword detected" });
  }
  if (containsAny(t, UNABLE_KEYWORDS[language] ?? UNABLE_KEYWORDS.en)) {
    signals.push({ type: "UNABLE_TO_COMPLETE_CHECKIN", severity: "MEDIUM" as Severity, evidence: "unable-to-complete keyword detected" });
  }

  return signals;
}

/**
 * Deterministic decision engine. Given extracted signals and session state,
 * decide the workflow action.
 */
export function decide(
  signals: SafetySignal[],
  session: { status: string; outcome?: string | null }
): {
  action: "ROUTINE" | "RETRY" | "ESCALATE" | "HUMAN_REVIEW";
  escalation?: {
    triggerCategory: TriggerCategory;
    severity: Severity;
    evidence: string;
  };
  reason: string;
} {
  // Highest severity wins
  const severityRank: Record<Severity, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
  let top: SafetySignal | null = null;
  for (const s of signals) {
    if (!top || severityRank[s.severity] > severityRank[top.severity]) {
      top = s;
    }
  }

  if (!top) {
    return { action: "ROUTINE", reason: "no concerning signals; routine check-in" };
  }

  // Help request or concerning symptom => escalate
  if (
    top.type === "PATIENT_REQUESTS_HELP" ||
    top.type === "REPORTS_CONCERNING_SYMPTOM"
  ) {
    const category: TriggerCategory =
      top.type === "PATIENT_REQUESTS_HELP" ? "HELP_REQUESTED" : "CONCERNING_SYMPTOM";
    return {
      action: "ESCALATE",
      escalation: { triggerCategory: category, severity: top.severity, evidence: top.evidence ?? "" },
      reason: `${top.type} detected`,
    };
  }

  // Confusion / unable to complete => human review (non-critical)
  if (top.type === "CONFUSION_REPORTED" || top.type === "UNABLE_TO_COMPLETE_CHECKIN") {
    return {
      action: "HUMAN_REVIEW",
      escalation: {
        triggerCategory: "CONFUSION",
        severity: top.severity,
        evidence: top.evidence ?? "",
      },
      reason: `${top.type} - caregiver review recommended`,
    };
  }

  // No response / uncertain => retry
  if (top.type === "NO_RESPONSE" || top.type === "TRANSCRIPTION_UNCERTAIN") {
    return { action: "RETRY", reason: top.type };
  }

  return { action: "ROUTINE", reason: "signals reviewed, no escalation required" };
}

export function signalToCategory(signal: SafetySignal): TriggerCategory {
  switch (signal.type) {
    case "PATIENT_REQUESTS_HELP": return "HELP_REQUESTED";
    case "REPORTS_CONCERNING_SYMPTOM": return "CONCERNING_SYMPTOM";
    case "CONFUSION_REPORTED": return "CONFUSION";
    case "UNABLE_TO_COMPLETE_CHECKIN": return "UNABLE_TO_COMPLETE";
    case "NO_RESPONSE": return "NO_RESPONSE";
    case "TRANSCRIPTION_UNCERTAIN": return "TRANSCRIPTION_UNCERTAIN";
    case "ROUTINE_CHECKIN_COMPLETE": return "ROUTINE_COMPLETE";
    case "HUMAN_REVIEW_REQUIRED": return "CONFUSION";
  }
}

export { mapCategoryToSignal };
