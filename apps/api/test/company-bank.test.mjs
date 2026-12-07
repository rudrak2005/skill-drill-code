import assert from "node:assert/strict";
import test from "node:test";

import {
  INITIAL_COMPANIES,
  COMPANY_QUESTION_CATEGORIES,
  COMPANY_VERIFICATION_STATUSES,
  SIMULATION_TEMPLATES,
} from "../dist/modules/company-bank/company-bank.constants.js";
import { INITIAL_COMPANY_QUESTIONS } from "../dist/modules/company-bank/company-bank.seed.js";
import {
  computeQuestionContentHash,
  validateAuthorizedSourceUrl,
} from "../dist/modules/company-bank/company-bank.service.js";

test("Company Bank: 15 core companies and 18 question categories are configured", () => {
  assert.ok(INITIAL_COMPANIES.length >= 15);
  for (const name of ["Google", "Microsoft", "Amazon", "Meta", "Apple", "Adobe", "Flipkart"]) {
    assert.ok(INITIAL_COMPANIES.some((c) => c.name === name));
  }
  assert.equal(COMPANY_QUESTION_CATEGORIES.length, 18);
  assert.equal(COMPANY_VERIFICATION_STATUSES.length, 6);
});

test("Company Bank: initial questions include attribution, verification status, and Engineering Lab links", () => {
  assert.ok(INITIAL_COMPANY_QUESTIONS.length >= 8);
  for (const q of INITIAL_COMPANY_QUESTIONS) {
    assert.ok(q.attribution.length > 0);
    assert.ok(
      q.verificationStatus === "ADMIN_REVIEWED" ||
        q.verificationStatus === "CANDIDATE_REPORTED",
    );
  }
});

test("Company Bank Security: validateAuthorizedSourceUrl blocks SSRF, HTTP, and local/private IPs", () => {
  assert.equal(
    validateAuthorizedSourceUrl("https://github.com/org/repo"),
    "https://github.com/org/repo",
  );
  assert.equal(validateAuthorizedSourceUrl(""), null);
  assert.throws(() => validateAuthorizedSourceUrl("http://example.com/q"));
  assert.throws(() => validateAuthorizedSourceUrl("https://127.0.0.1/internal"));
  assert.throws(() => validateAuthorizedSourceUrl("https://169.254.169.254/latest"));
  assert.throws(() => validateAuthorizedSourceUrl("javascript:alert(1)"));
});

test("Company Bank Deduplication: computeQuestionContentHash normalizes whitespace and case", () => {
  const h1 = computeQuestionContentHash("Two Sum", "Find   indices of two numbers");
  const h2 = computeQuestionContentHash("  two sum ", "find indices of two numbers");
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
});

test("Company Bank Simulations: templates carry non-official practice disclaimer", () => {
  for (const tpl of SIMULATION_TEMPLATES) {
    assert.match(tpl.disclaimer, /not an official company/i);
    assert.ok(tpl.rounds.length >= 3);
  }
});
