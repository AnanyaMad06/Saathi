import test from "node:test";
import assert from "node:assert/strict";
import { extractSignals, decide } from "../src/services/safety.service.js";

test("extractSignals detects an English help request", () => {
  const signals = extractSignals("I need help, please call someone", "en");
  assert.ok(signals.some((s) => s.type === "PATIENT_REQUESTS_HELP"));
});

test("extractSignals detects a Hindi help request", () => {
  const signals = extractSignals("मदद चाहिए।", "hi");
  assert.ok(signals.some((s) => s.type === "PATIENT_REQUESTS_HELP"));
});

test("extractSignals detects a Marathi concern", () => {
  const signals = extractSignals("मला दुखते आहे", "mr");
  assert.ok(signals.some((s) => s.type === "REPORTS_CONCERNING_SYMPTOM"));
});

test("extractSignals returns NO_RESPONSE for empty transcript", () => {
  const signals = extractSignals("   ", "en");
  assert.deepEqual(
    signals.map((s) => s.type),
    ["NO_RESPONSE"]
  );
});

test("extractSignals returns no signals for a routine response", () => {
  const signals = extractSignals("I am feeling fine today, thank you", "en");
  assert.equal(signals.length, 0);
});

test("decide escalates on a help request", () => {
  const signals = extractSignals("Please, I need help", "en");
  const decision = decide(signals, { status: "STARTED", outcome: null });
  assert.equal(decision.action, "ESCALATE");
  assert.equal(decision.escalation?.triggerCategory, "HELP_REQUESTED");
  assert.equal(decision.escalation?.severity, "HIGH");
});

test("decide escalates on a concerning symptom", () => {
  const signals = extractSignals("I have chest pain", "en");
  const decision = decide(signals, { status: "STARTED", outcome: null });
  assert.equal(decision.action, "ESCALATE");
  assert.equal(decision.escalation?.triggerCategory, "CONCERNING_SYMPTOM");
});

test("decide requests human review for confusion", () => {
  const signals = extractSignals("I am confused, I don't know what day it is", "en");
  const decision = decide(signals, { status: "STARTED", outcome: null });
  assert.equal(decision.action, "HUMAN_REVIEW");
});

test("decide retries on no response", () => {
  const signals = extractSignals("", "en");
  const decision = decide(signals, { status: "STARTED", outcome: null });
  assert.equal(decision.action, "RETRY");
});

test("decide returns ROUTINE for no signals", () => {
  const decision = decide([], { status: "STARTED", outcome: null });
  assert.equal(decision.action, "ROUTINE");
});
