import test from "node:test";
import assert from "node:assert/strict";
import {
  PROCTORING_POLICY_PRESETS,
  evaluateProctoringPolicy,
} from "../dist/modules/platform-ux/platform-ux.utils.js";

test("Day 85: Proctoring presets include transparency notices", () => {
  assert.ok(PROCTORING_POLICY_PRESETS.length >= 3);
  for (const preset of PROCTORING_POLICY_PRESETS) {
    assert.ok(preset.transparencyNotice.length > 20);
  }
});

test("Day 85: Policy engine transitions compliant -> warning -> flagged", () => {
  const compliant = evaluateProctoringPolicy({
    focusEvents: [],
    requireFullscreen: false,
    trackFocus: true,
    presetId: "strict_assessment",
  });
  assert.equal(compliant.policyStatus, "compliant");

  const warning = evaluateProctoringPolicy({
    focusEvents: [
      { type: "window_blur", at: "2026-11-27T10:00:00Z" },
      { type: "tab_hidden", at: "2026-11-27T10:01:00Z" },
    ],
    requireFullscreen: true,
    trackFocus: true,
    presetId: "strict_assessment",
  });
  assert.equal(warning.policyStatus, "warning");
  assert.equal(warning.blurCount, 2);

  const flagged = evaluateProctoringPolicy({
    focusEvents: [
      { type: "window_blur", at: "2026-11-27T10:00:00Z" },
      { type: "tab_hidden", at: "2026-11-27T10:01:00Z" },
      { type: "fullscreen_exit", at: "2026-11-27T10:02:00Z" },
    ],
    requireFullscreen: true,
    trackFocus: true,
    presetId: "strict_assessment",
  });
  assert.equal(flagged.policyStatus, "flagged");
  assert.equal(flagged.fullscreenExits, 1);
});
