/**
 * Demo voice provider - SCRIPTED, clearly labelled.
 * Never pretends to be live AI. Used when no real provider credentials are configured.
 */
import type {
  LanguageModelProvider,
  SpeechRecognitionProvider,
  SpeechSynthesisProvider,
} from "./base.js";
import { createRealVoiceProviders } from "./real.js";
import { config } from "../../config.js";
import { logger } from "../../logger.js";

const DEMO_PREFIX = "[DEMO VOICE]";

const GREETINGS: Record<string, string> = {
  en: "Hello, this is your Saathi wellness check-in. How are you feeling today?",
  hi: "नमस्ते, यह आपकी साथी वेलनेस चेक-इन है। आप आज कैसा महसूस कर रहे हैं?",
  mr: "नमस्कार, ही आपली साथी वेलनेस चेक-इन आहे. आप आज कसे आहात?",
};

const HELP_RESPONSES: Record<string, string> = {
  en: "I understand you would like help. I have let your caregiver know. They will be in touch shortly.",
  hi: "मैं समझ गया कि आपको मदद चाहिए। मैंने आपकी देखभाल करने वाले को सूचित कर दिया है। वे जल्द ही आपसे संपर्क करेंगे।",
  mr: "मला समजले की आपल्याला मदत हवी आहे. मी आपल्या काळजी घेणाऱ्याला कळवले आहे. ते लवकरच आपसे संपर्क करतील.",
};

const CONCERN_RESPONSES: Record<string, string> = {
  en: "I am sorry you are feeling unwell. I have notified your caregiver who can assist you.",
  hi: "मुझे खेद है कि आप अस्वस्थ महसूस कर रहे हैं। मैंने आपके देखभाल करने वाले को सूचित कर दिया है।",
  mr: "मला वाईट वाटते की आपले आरोग्य चांगले नाही. मी आपल्या काळजी घेणाऱ्याला कळवले आहे.",
};

const CONFUSION_RESPONSES: Record<string, string> = {
  en: "No problem at all. Take your time. Would you like me to repeat the question?",
  hi: "कोई समस्या नहीं। अपना समय लें। क्या मैं सवाल दोहराऊं?",
  mr: "कोणती समस्या नाही. आपण आपला वेळ घ्या. मी प्रश्न पुन्हा सांगू का?",
};

const UNABLE_RESPONSES: Record<string, string> = {
  en: "That is alright. We can try again later. Your caregiver has been informed.",
  hi: "कोई समस्या नहीं। हम बाद में फिर कोशिश कर सकते हैं। आपके देखभाल करने वाले को सूचित कर दिया गया है।",
  mr: "चालेल. आपण नंतर पुन्हा प्रयत्न करू शकता. आपल्या काळजी घेणाऱ्याला कळवले आहे.",
};

const DEFAULT_RESPONSES: Record<string, string> = {
  en: "Thank you for sharing. Is there anything else you would like to tell me?",
  hi: "शेयर करने के लिए धन्यवाद। क्या आप कुछ और बताना चाहेंगे?",
  mr: "शेअर केल्याबद्दल धन्यवाद. आपला काही वर सांगायचं आहे का?",
};

function t(language: string, map: Record<string, string>): string {
  return map[language] ?? map.en;
}

export class DemoSpeechRecognitionProvider implements SpeechRecognitionProvider {
  name = "saathi-demo-speech";
  async transcribe(audioBase64: string, language: string): Promise<{ text: string; confidence: number }> {
    logger.info({ language, hasAudio: Boolean(audioBase64) }, `${DEMO_PREFIX} transcribe`);
    // In demo mode we accept text passthrough when the caller also supplied `text`.
    // Otherwise return a placeholder transcript clearly marked as simulated.
    return {
      text: `[${DEMO_PREFIX}] simulated transcript (language: ${language})`,
      confidence: 0.95,
    };
  }
}

export class DemoLanguageModelProvider implements LanguageModelProvider {
  name = "saathi-demo-llm";
  async respond(transcript: string, language: string, _context?: string[]): Promise<{ text: string }> {
    const lower = (transcript || "").toLowerCase();
    let response: string;

    if (lower.includes("help") || lower.includes("मदद") || lower.includes("मदत")) {
      response = t(language, HELP_RESPONSES);
    } else if (
      lower.includes("pain") ||
      lower.includes("हurt") ||
      lower.includes("दर्द") ||
      lower.includes("दुखते") ||
      lower.includes("unwell") ||
      lower.includes("बीमार") ||
      lower.includes("अस्वस्थ")
    ) {
      response = t(language, CONCERN_RESPONSES);
    } else if (
      lower.includes("confus") ||
      lower.includes("नहीं पता") ||
      lower.includes("माहित नाही")
    ) {
      response = t(language, CONFUSION_RESPONSES);
    } else if (
      lower.includes("can't") ||
      lower.includes("unable") ||
      lower.includes("थका") ||
      lower.includes("थकलेलं")
    ) {
      response = t(language, UNABLE_RESPONSES);
    } else if (lower.includes("greeting") || lower.trim().length === 0) {
      response = t(language, GREETINGS);
    } else {
      response = t(language, DEFAULT_RESPONSES);
    }

    logger.info({ language, transcript }, `${DEMO_PREFIX} respond`);
    return { text: `${DEMO_PREFIX} ${response}` };
  }
}

export class DemoSpeechSynthesisProvider implements SpeechSynthesisProvider {
  name = "saathi-demo-tts";
  async synthesize(text: string, language: string): Promise<{ audioBase64: string; format: string }> {
    logger.info({ language, textLength: text.length }, `${DEMO_PREFIX} synthesize`);
    // Return silence (base64-encoded empty MP3-ish placeholder) so the client can play
    // something. The real spoken text is also delivered in the response text field.
    const silence = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
    return { audioBase64: silence, format: "mp3" };
  }
}

export function createVoiceProviders() {
  // REAL providers are always preferred when credentials exist.
  if (config.providers.openaiApiKey) {
    logger.info("real voice providers active (OpenAI)");
    return createRealVoiceProviders();
  }
  // Demo adapters remain ONLY as an explicit, labelled local fallback.
  if (config.demoMode) {
    logger.warn(`${DEMO_PREFIX} fallback active - set OPENAI_API_KEY for real voice`);
    return {
      stt: new DemoSpeechRecognitionProvider(),
      llm: new DemoLanguageModelProvider(),
      tts: new DemoSpeechSynthesisProvider(),
    };
  }
  throw new Error(
    "Voice providers are not configured. Set OPENAI_API_KEY on the backend or enable DEMO_MODE for a labelled local demo."
  );
}
