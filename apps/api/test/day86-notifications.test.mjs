import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_REMINDER_TEMPLATES,
  normalizeCategory,
  normalizeChannel,
} from "../dist/modules/platform-ux/platform-ux.utils.js";

test("Day 86: Notification channel and category normalization", () => {
  assert.equal(normalizeChannel("EMAIL"), "email");
  assert.equal(normalizeChannel("push"), "push");
  assert.equal(normalizeChannel("unknown"), "in_app");

  assert.equal(normalizeCategory("CONTEST"), "contest");
  assert.equal(normalizeCategory("assessment"), "assessment");
  assert.equal(normalizeCategory("invalid"), "challenge");
});

test("Day 86: Default reminder templates cover challenge, contest, and assessment", () => {
  const categories = new Set(DEFAULT_REMINDER_TEMPLATES.map((t) => t.category));
  assert.ok(categories.has("challenge"));
  assert.ok(categories.has("contest"));
  assert.ok(categories.has("assessment"));
});
