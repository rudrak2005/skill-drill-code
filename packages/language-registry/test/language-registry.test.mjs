import assert from "node:assert/strict";
import test from "node:test";

import {
  LANGUAGE_REGISTRY_VERSION,
  getLanguageProfile,
  isLanguageEnabled,
  listLanguageProfiles,
  normalizeDiagnosticOutput,
  resolveRuntimeArgs,
} from "../dist/index.js";

test("Centralized language registry exposes initial Phase 7 languages and disables future ones", () => {
  assert.equal(LANGUAGE_REGISTRY_VERSION, "1.0.0");

  const enabled = listLanguageProfiles(false).map((p) => p.language);
  assert.deepEqual(enabled, [
    "CPP",
    "CPP20",
    "C",
    "PYTHON",
    "JAVA",
    "JAVASCRIPT",
  ]);

  assert.equal(isLanguageEnabled("CPP"), true);
  assert.equal(isLanguageEnabled("PYTHON"), true);
  assert.equal(isLanguageEnabled("JAVA"), true);
  assert.equal(isLanguageEnabled("JAVASCRIPT"), true);
  assert.equal(isLanguageEnabled("RUST"), false);
  assert.equal(isLanguageEnabled("GO"), false);
});

test("Compiled vs interpreted profiles have non-shell commands and valid resource bounds", () => {
  for (const profile of listLanguageProfiles(true)) {
    assert.ok(profile.sourceFileName.length > 0);
    assert.ok(profile.runtimeBinary.length > 0);
    assert.ok(!profile.runtimeArgs.includes("-c"));
    assert.ok(profile.defaultTimeLimitMs >= 200);
    assert.ok(profile.defaultMemoryLimitMb >= 16);
    if (profile.compilerBinary) {
      assert.ok(profile.artifactFileName);
    }
  }
});

test("Runtime memory placeholder substitution and diagnostic path redaction work accurately", () => {
  const javaProfile = getLanguageProfile("JAVA");
  assert.ok(javaProfile);
  const javaArgs = resolveRuntimeArgs(javaProfile, 384);
  assert.ok(javaArgs.includes("-Xmx384m"));

  const jsProfile = getLanguageProfile("JAVASCRIPT");
  assert.ok(jsProfile);
  const jsArgs = resolveRuntimeArgs(jsProfile, 256);
  assert.ok(jsArgs.includes("--max-old-space-size=256"));

  const cleaned = normalizeDiagnosticOutput(
    "/tmp/aaei-sbx-1234/main.cpp:4:5: error: expected ';'",
    "/tmp/aaei-sbx-1234",
  );
  assert.equal(cleaned, "/sandbox/main.cpp:4:5: error: expected ';'");
});
