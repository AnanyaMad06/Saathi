import { prisma } from "../lib/prisma.js";
import { extractSignals, decide, signalToCategory } from "../services/safety.service.js";
import { createEscalation } from "../services/escalation.service.js";
import { createVoiceProviders } from "../providers/voice/demo.js";
import type {
  SpeechRecognitionProvider,
  LanguageModelProvider,
  SpeechSynthesisProvider,
} from "../providers/voice/base.js";
import { HttpError } from "../middleware/error.js";
import { logger } from "../logger.js";

let providers: {
  stt: SpeechRecognitionProvider;
  llm: LanguageModelProvider;
  tts: SpeechSynthesisProvider;
} | null = null;

function getProviders() {
  if (!providers) {
    providers = createVoiceProviders();
  }
  return providers;
}

export async function transcribeVoice(input: {
  sessionId: string;
  language: string;
  audioBase64?: string;
  text?: string;
}) {
  const { stt } = getProviders();
  const text = input.text || "";
  let result;
  if (text) {
    result = { text, confidence: 1.0 };
  } else if (input.audioBase64) {
    result = await stt.transcribe(input.audioBase64, input.language);
  } else {
    throw new HttpError("Provide either text or audioBase64", 400, "VALIDATION_ERROR");
  }
  return result;
}

export interface VoiceRespondOutput {
  transcript: string;
  aiResponse: string;
  audioBase64: string;
  format: string;
  signals: any[];
  decision: any;
  escalation?: any;
  demo: boolean;
}

export async function respondToVoice(input: {
  sessionId: string;
  transcript: string;
  language: string;
}): Promise<VoiceRespondOutput> {
  const { llm, tts } = getProviders();
  const language = input.language || "en";

  // 1. Safety signal extraction (deterministic, separate from LLM)
  const signals = extractSignals(input.transcript, language as any);

  // 2. Load session for context
  const session = await prisma.checkInSession.findUnique({
    where: { id: input.sessionId },
  });
  if (!session) {
    throw new HttpError("Session not found", 404, "NOT_FOUND");
  }

  // 3. AI response
  const ai = await llm.respond(input.transcript, language, session.transcript ? [session.transcript] : undefined);

  // 4. Deterministic decision
  const decision = decide(signals, { status: session.status, outcome: session.outcome ?? null });

  // 5. Persist transcript + signals on session
  const updated = await prisma.checkInSession.update({
    where: { id: input.sessionId },
    data: {
      transcript: (session.transcript ? session.transcript + "\n" : "") + input.transcript,
      concernSignals: JSON.stringify(signals),
      status: "STARTED",
      language,
    },
  });

  let escalation;
  if (decision.action === "ESCALATE" && decision.escalation) {
    escalation = await createEscalation({
      patientId: updated.patientId,
      sessionId: updated.id,
      triggerCategory: decision.escalation.triggerCategory,
      severity: decision.escalation.severity,
      triggerEvidence: {
        signal: decision.escalation,
        transcript: input.transcript,
        language,
        sessionId: updated.id,
      },
      status: "CREATED",
    });
    // Update session outcome & link escalation
    await prisma.checkInSession.update({
      where: { id: updated.id },
      data: {
        outcome: "CONCERN_REPORTED" as any,
        escalation: { connect: { id: escalation.id } },
      },
    });
  } else if (decision.action === "ROUTINE" && signals.length === 0) {
    await prisma.checkInSession.update({
      where: { id: updated.id },
      data: { outcome: "ROUTINE_COMPLETED" as any, status: "COMPLETED", completedAt: new Date() },
    });
  } else if (decision.action === "RETRY") {
    await prisma.checkInSession.update({
      where: { id: updated.id },
      data: { status: "STARTED" },
    });
  }

  // 6. Synthesize speech
  const spoken = await tts.synthesize(ai.text, language);

  return {
    transcript: input.transcript,
    aiResponse: ai.text,
    audioBase64: spoken.audioBase64,
    format: spoken.format,
    signals,
    decision,
    escalation,
    demo: true,
  };
}

export async function synthesizeVoice(input: { text: string; language: string }) {
  const { tts } = getProviders();
  return tts.synthesize(input.text, input.language);
}

export function getProviderNames() {
  const p = getProviders();
  return { stt: p.stt.name, llm: p.llm.name, tts: p.tts.name };
}

export const voiceService = {
  transcribeVoice,
  respondToVoice,
  synthesizeVoice,
  getProviderNames,
};
