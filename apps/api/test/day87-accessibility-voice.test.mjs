import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDeterministicVoiceScript,
  clampVoiceRate,
  runDeterministicAccessibilityAudit,
} from "../dist/modules/platform-ux/platform-ux.utils.js";

test("Day 87: Voice playback rate clamps to 0.75x - 2.0x", () => {
  assert.equal(clampVoiceRate(0.2), 0.75);
  assert.equal(clampVoiceRate(1.5), 1.5);
  assert.equal(clampVoiceRate(4.0), 2.0);
  assert.equal(clampVoiceRate(undefined), 1.0);
});

test("Day 87: Deterministic voice script strips markdown and code blocks", () => {
  const script = buildDeterministicVoiceScript(
    "Two Sum",
    "Find two numbers.\n```ts\nconst x = 1;\n```\nReturn indices.",
  );
  assert.ok(script.includes("Two Sum"));
  assert.ok(script.includes("Code block omitted for audio clarity."));
  assert.ok(!script.includes("```"));
});

test("Day 87: Accessibility audit computes score and WCAG findings", () => {
  const audit = runDeterministicAccessibilityAudit({
    routePath: "/accessibility",
    highContrast: true,
    screenReaderMode: true,
    voiceRate: 1.25,
    keyboardOnlyMode: true,
  });
  assert.equal(audit.score, 100);
  assert.equal(audit.findings.length, 4);
});
