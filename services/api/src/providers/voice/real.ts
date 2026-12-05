/**
 * REAL voice providers. These make actual HTTPS calls to hosted APIs.
 * No keys are stored in any client bundle - all calls happen on the backend.
 */
import { config } from "../../config.js";
import { logger } from "../../logger.js";
import type {
  LanguageModelProvider,
  SpeechRecognitionProvider,
  SpeechSynthesisProvider,
} from "./base.js";

export class ProviderNotConfiguredError extends Error {
  constructor(provider: string) {
    super(`${provider} is not configured. Set the required API key on the backend.`);
    this.name = "ProviderNotConfiguredError";
  }
}

const SAFETY_SYSTEM_PROMPT = `You are Saathi, a calm wellness check-in companion for elderly patients.
Rules you MUST follow:
- Speak in short, warm, simple sentences in the patient's language.
- Ask one concise question at a time.
- NEVER diagnose any medical condition. NEVER give medication advice.
- NEVER claim to detect emergencies, seizures, heart attacks or strokes.
- Do not invent clinical facts or give false reassurance.
- If the patient asks for help or reports pain/discomfort, acknowledge it and say a trusted caregiver has been informed.
- If you do not understand, say so kindly and ask them to repeat.
- You are not a doctor and cannot replace professional care.`;

function languageName(language: string): string {
  return { en: "English", hi: "Hindi", mr: "Marathi" }[language] || language;
}

/* ---------------- Speech to text (OpenAI Whisper) ---------------- */
export class OpenAISpeechRecognitionProvider implements SpeechRecognitionProvider {
  name = "openai-whisper";
  async transcribe(audioBase64: string, language: string): Promise<{ text: string; confidence: number }> {
    const key = config.providers.openaiApiKey;
    if (!key) throw new ProviderNotConfiguredError("OpenAI speech-to-text");

    const bytes = Buffer.from(audioBase64, "base64");
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: "audio/mpeg" }), "audio.mp3");
    form.append("model", "whisper-1");
    if (language && language !== "auto") form.append("language", language);

    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error({ status: response.status, detail }, "OpenAI transcription failed");
      throw new Error(`Speech recognition failed (${response.status})`);
    }
    const data = (await response.json()) as { text: string };
    return { text: data.text, confidence: 1 };
  }
}

/* ---------------- Language model (OpenAI Chat Completions) ---------------- */
export class OpenAILanguageModelProvider implements LanguageModelProvider {
  name = "openai-chat";
  async respond(transcript: string, language: string, context?: string[]): Promise<{ text: string }> {
    const key = config.providers.openaiApiKey;
    if (!key) throw new ProviderNotConfiguredError("OpenAI language model");

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.4,
        messages: [
          { role: "system", content: `${SAFETY_SYSTEM_PROMPT}\nRespond in ${languageName(language)}.` },
          ...(context || []).map((c) => ({ role: "assistant" as const, content: c })),
          { role: "user", content: transcript },
        ],
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error({ status: response.status, detail }, "OpenAI chat failed");
      throw new Error(`Conversation failed (${response.status})`);
    }
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Conversation provider returned no response");
    return { text };
  }
}

/* ---------------- Text to speech (OpenAI TTS) ---------------- */
export class OpenAISpeechSynthesisProvider implements SpeechSynthesisProvider {
  name = "openai-tts";
  async synthesize(text: string, language: string): Promise<{ audioBase64: string; format: string }> {
    const key = config.providers.openaiApiKey;
    if (!key) throw new ProviderNotConfiguredError("OpenAI text-to-speech");

    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "tts-1",
        voice: "alloy",
        input: text,
        response_format: "mp3",
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error({ status: response.status, detail, language }, "OpenAI TTS failed");
      throw new Error(`Speech synthesis failed (${response.status})`);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    return { audioBase64: buffer.toString("base64"), format: "mp3" };
  }
}

/* ---------------- Text to speech (ElevenLabs, better Indic languages) ---------------- */
export class ElevenLabsSpeechSynthesisProvider implements SpeechSynthesisProvider {
  name = "elevenlabs-tts";
  async synthesize(text: string, language: string): Promise<{ audioBase64: string; format: string }> {
    const key = config.providers.elevenlabsApiKey;
    if (!key) throw new ProviderNotConfiguredError("ElevenLabs text-to-speech");

    const voiceId =
      process.env.ELEVENLABS_VOICE_ID ||
      (language === "hi" ? "EXAVITQu4vr4xnSDxMaL" : "21m00Tcm4TlvDq8ikWAM");

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "xi-api-key": key,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.6, similarity_boost: 0.7 },
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error({ status: response.status, detail, language }, "ElevenLabs TTS failed");
      throw new Error(`Speech synthesis failed (${response.status})`);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    return { audioBase64: buffer.toString("base64"), format: "mp3" };
  }
}

export function createRealVoiceProviders() {
  return {
    stt: new OpenAISpeechRecognitionProvider(),
    llm: new OpenAILanguageModelProvider(),
    tts: config.providers.elevenlabsApiKey
      ? new ElevenLabsSpeechSynthesisProvider()
      : new OpenAISpeechSynthesisProvider(),
  };
}
