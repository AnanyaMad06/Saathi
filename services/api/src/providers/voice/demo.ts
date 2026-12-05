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
  async respond(transcript: string, language: string, context?: string[]): Promise<{ text: string }> {
    const lower = (transcript || "").toLowerCase();
    const turnCount = context?.[0] ? context[0].split("\n").filter(Boolean).length : 0;
    let response: string;

    if (
      lower.includes("stop") ||
      lower.includes("done") ||
      lower.includes("that's all") ||
      lower.includes("thats all") ||
      lower.includes("nothing else") ||
      lower.includes("bye") ||
      lower.includes("thank you")
    ) {
      response =
        "Got it, I have saved today's wellness notes for your caregiver. Please rest well, and I will check in with you again at your next scheduled slot.";
    } else if (lower.includes("help") || lower.includes("emergency") || lower.includes("मदद") || lower.includes("मदत")) {
      response = t(language, HELP_RESPONSES);
    } else if (lower.includes("dizz") || lower.includes("lightheaded") || lower.includes("spinning") || lower.includes("faint")) {
      response =
        "Please sit or lie down right away, take slow deep breaths, and sip some water. Have you had water or food recently, or is the dizziness getting worse?";
    } else if (
      lower.includes("pain") ||
      lower.includes("hurt") ||
      lower.includes("ache") ||
      lower.includes("chest") ||
      lower.includes("दर्द") ||
      lower.includes("दुखते")
    ) {
      response =
        "I am sorry you are experiencing pain. Please rest comfortably. On a scale of 1 to 10, how strong is the pain, and did it start suddenly? I am also alerting your caregiver.";
    } else if (
      lower.includes("fever") ||
      lower.includes("cough") ||
      lower.includes("cold") ||
      lower.includes("unwell") ||
      lower.includes("sick") ||
      lower.includes("not good") ||
      lower.includes("not feeling well") ||
      lower.includes("बीमार") ||
      lower.includes("अस्वस्थ")
    ) {
      response =
        "Please take it easy and stay hydrated with warm water or fluids. Have you checked your temperature or taken your scheduled medicine today?";
    } else if (lower.includes("sleep") || lower.includes("tired") || lower.includes("weak") || lower.includes("exhausted")) {
      response =
        "Rest is very important. Roughly how many hours did you sleep last night, and have you had anything to eat or drink this morning?";
    } else if (lower.includes("med") || lower.includes("pill") || lower.includes("tablet") || lower.includes("dose")) {
      response =
        "Thank you for sharing about your medication. Did you take today's dose on time, or are you feeling any side effects?";
    } else if (
      lower.includes("water") ||
      lower.includes("yes") ||
      lower.includes("ate") ||
      lower.includes("fine") ||
      lower.includes("good") ||
      lower.includes("better") ||
      lower.includes("okay")
    ) {
      response =
        turnCount === 0
          ? "I am glad to hear that! Have you had enough water today and taken your regular medicines?"
          : "That is great to hear. Are you experiencing any discomfort, or would you like me to wrap up this check-in?";
    } else if (lower.includes("confus") || lower.includes("नहीं पता") || lower.includes("माहित नाही")) {
      response = t(language, CONFUSION_RESPONSES);
    } else if (lower.includes("can't") || lower.includes("unable")) {
      response = t(language, UNABLE_RESPONSES);
    } else if (lower.includes("greeting") || lower.trim().length === 0) {
      response = t(language, GREETINGS);
    } else {
      const followUps = [
        "Thank you for letting me know. How are your energy levels and hydration today?",
        "I have noted that in your wellness log. Have you taken your medicines today, or is anything bothering you?",
        "Got it, I am tracking that for your caregiver. Is there anything else you want to share before we wrap up?",
      ];
      response = followUps[turnCount % followUps.length];
    }

    logger.info({ language, transcript, turnCount }, `${DEMO_PREFIX} respond`);
    return { text: response };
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
