/**
 * Voice provider interfaces.
 * Business logic depends only on these interfaces, not on any single SDK.
 */
export interface SpeechRecognitionProvider {
  name: string;
  transcribe(audioBase64: string, language: string): Promise<{ text: string; confidence: number }>;
}

export interface LanguageModelProvider {
  name: string;
  respond(transcript: string, language: string, context?: string[]): Promise<{ text: string }>;
}

export interface SpeechSynthesisProvider {
  name: string;
  synthesize(text: string, language: string): Promise<{ audioBase64: string; format: string }>;
}
