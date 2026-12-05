import test from "node:test";
import assert from "node:assert/strict";

// Set credentials BEFORE importing config (real providers read config at call time).
process.env.OPENAI_API_KEY = "sk-test-key";
process.env.RESEND_API_KEY = "re-test-key";
process.env.FROM_EMAIL = "Saathi <noreply@example.com>";
process.env.TWILIO_ACCOUNT_SID = "ACtest";
process.env.TWILIO_AUTH_TOKEN = "test-token";
process.env.TWILIO_FROM_NUMBER = "+15550000000";

const originalFetch = globalThis.fetch;
const calls: { url: string; init?: RequestInit }[] = [];

globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const u = String(url);
  calls.push({ url: u, init });
  if (u.includes("chat/completions")) {
    return new Response(
      JSON.stringify({ choices: [{ message: { content: "I am here to help." } }] }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }
  if (u.includes("audio/transcriptions")) {
    return new Response(JSON.stringify({ text: "मदद चाहिए" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }
  if (u.includes("audio/speech")) {
    return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 });
  }
  if (u.includes("api.resend.com")) {
    return new Response(JSON.stringify({ id: "email-123" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }
  if (u.includes("api.twilio.com")) {
    return new Response(JSON.stringify({ sid: "SM123" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }
  return new Response("{}", { status: 200 });
}) as typeof fetch;

const real = await import("../src/providers/voice/real.js");
const notifReal = await import("../src/providers/notification/real.js");

test("real LLM calls OpenAI chat completions with auth and returns text", async () => {
  const provider = new real.OpenAILanguageModelProvider();
  const res = await provider.respond("I feel pain", "en");
  assert.equal(res.text, "I am here to help.");
  const call = calls.find((c) => c.url.includes("chat/completions"));
  assert.ok(call, "chat endpoint called");
  const headers = call!.init?.headers as Record<string, string>;
  assert.equal(headers.Authorization, "Bearer sk-test-key");
});

test("real STT calls OpenAI transcriptions", async () => {
  const provider = new real.OpenAISpeechRecognitionProvider();
  const res = await provider.transcribe(Buffer.from("audio").toString("base64"), "hi");
  assert.equal(res.text, "मदद चाहिए");
  assert.ok(calls.some((c) => c.url.includes("audio/transcriptions")));
});

test("real TTS returns base64 audio", async () => {
  const provider = new real.OpenAISpeechSynthesisProvider();
  const res = await provider.synthesize("Hello", "en");
  assert.equal(res.format, "mp3");
  assert.equal(Buffer.from(res.audioBase64, "base64").length, 4);
});

test("real email calls Resend and reports provider message id", async () => {
  const provider = new notifReal.ResendEmailProvider();
  const res = await provider.send("u1", "ESCALATION_CREATED", {
    to: "caregiver@example.com",
    message: "Patient needs help",
  });
  assert.equal(res.ok, true);
  assert.equal(res.messageId, "email-123");
  assert.ok(calls.some((c) => c.url.includes("api.resend.com")));
});

test("real SMS calls Twilio with To/From/Body", async () => {
  const provider = new notifReal.TwilioSMSProvider();
  const res = await provider.send("u1", "ESCALATION_CREATED", {
    to: "+911234567890",
    message: "Patient needs help",
  });
  assert.equal(res.ok, true);
  assert.equal(res.messageId, "SM123");
  const call = calls.find((c) => c.url.includes("api.twilio.com"));
  assert.ok(call);
  assert.match(String(call!.init?.body), /To=\%2B911234567890/);
});

test.after(() => {
  globalThis.fetch = originalFetch;
});
