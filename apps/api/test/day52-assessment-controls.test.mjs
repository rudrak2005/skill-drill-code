import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ASSESSMENT_CONTROLS_VERSION,
  evaluateAssessmentAccess,
  validateLanguageRestriction,
} from "../dist/modules/assessments/assessments.utils.js";
import { AssessmentsService } from "../dist/modules/assessments/assessments.service.js";

test("Day 52 Assessment Controls is versioned", () => {
  assert.equal(ASSESSMENT_CONTROLS_VERSION, "day52-assessment-controls-v1");
});

test("evaluateAssessmentAccess enforces visibility, invitation, windows, and attempt limits", () => {
  const now = new Date("2026-11-26T12:00:00Z");

  const notReady = evaluateAssessmentAccess({
    visibility: "PUBLIC",
    status: "DRAFT",
    maxAttempts: 1,
    startsAt: null,
    endsAt: null,
    isCreator: false,
    hasValidInvitation: false,
    completedAttemptsCount: 0,
    hasActiveAttempt: false,
    now,
  });
  assert.equal(notReady.allowed, false);
  assert.equal(notReady.reasonCode, "NOT_READY");

  const inviteRequired = evaluateAssessmentAccess({
    visibility: "INVITE_ONLY",
    status: "READY",
    maxAttempts: 1,
    startsAt: null,
    endsAt: null,
    isCreator: false,
    hasValidInvitation: false,
    completedAttemptsCount: 0,
    hasActiveAttempt: false,
    now,
  });
  assert.equal(inviteRequired.allowed, false);
  assert.equal(inviteRequired.reasonCode, "INVITE_REQUIRED");

  const notStarted = evaluateAssessmentAccess({
    visibility: "PUBLIC",
    status: "READY",
    maxAttempts: 1,
    startsAt: new Date("2026-11-27T12:00:00Z"),
    endsAt: null,
    isCreator: false,
    hasValidInvitation: false,
    completedAttemptsCount: 0,
    hasActiveAttempt: false,
    now,
  });
  assert.equal(notStarted.allowed, false);
  assert.equal(notStarted.reasonCode, "NOT_STARTED");

  const ended = evaluateAssessmentAccess({
    visibility: "PUBLIC",
    status: "READY",
    maxAttempts: 1,
    startsAt: null,
    endsAt: new Date("2026-11-25T12:00:00Z"),
    isCreator: false,
    hasValidInvitation: false,
    completedAttemptsCount: 0,
    hasActiveAttempt: false,
    now,
  });
  assert.equal(ended.allowed, false);
  assert.equal(ended.reasonCode, "ENDED");

  const maxAttempts = evaluateAssessmentAccess({
    visibility: "PUBLIC",
    status: "READY",
    maxAttempts: 2,
    startsAt: null,
    endsAt: null,
    isCreator: false,
    hasValidInvitation: false,
    completedAttemptsCount: 2,
    hasActiveAttempt: false,
    now,
  });
  assert.equal(maxAttempts.allowed, false);
  assert.equal(maxAttempts.reasonCode, "MAX_ATTEMPTS_REACHED");

  const allowedInvite = evaluateAssessmentAccess({
    visibility: "INVITE_ONLY",
    status: "READY",
    maxAttempts: 2,
    startsAt: new Date("2026-11-25T12:00:00Z"),
    endsAt: new Date("2026-11-27T12:00:00Z"),
    isCreator: false,
    hasValidInvitation: true,
    completedAttemptsCount: 1,
    hasActiveAttempt: false,
    now,
  });
  assert.equal(allowedInvite.allowed, true);
  assert.equal(allowedInvite.reasonCode, "ALLOWED");
});

test("validateLanguageRestriction blocks disallowed languages", () => {
  assert.equal(validateLanguageRestriction("python", ["python", "sql"]).allowed, true);
  assert.equal(validateLanguageRestriction("cpp", ["python", "sql"]).allowed, false);
});

test("AssessmentsService startAttempt enforces controls and creates attempt", async () => {
  const service = new AssessmentsService();
  let createdAttempt = null;

  service.prisma = {
    assessment: {
      async findUnique() {
        return {
          id: "assess-1",
          creatorId: "creator-1",
          visibility: "INVITE_ONLY",
          status: "READY",
          maxAttempts: 2,
          startsAt: null,
          endsAt: null,
          allowedLanguagesJson: ["python", "javascript"],
          executionRestrictionsJson: {
            disableCopyPaste: true,
            tabSwitchLimit: 2,
            customInputEnabled: false,
            strictTimeLimitMs: 1500,
          },
          invitations: [
            {
              id: "inv-1",
              email: "candidate@example.com",
              inviteToken: "tok-123",
              status: "PENDING",
              expiresAt: null,
            },
          ],
          attempts: [],
        };
      },
    },
    assessmentAttempt: {
      async create({ data }) {
        createdAttempt = { id: "att-1", ...data };
        return createdAttempt;
      },
    },
    assessmentInvitation: {
      async updateMany() {
        return { count: 1 };
      },
    },
  };

  const started = await service.startAttempt(
    "assess-1",
    "cand-user-1",
    "candidate@example.com",
    "tok-123",
  );

  assert.equal(started.resumed, false);
  assert.equal(started.attempt.attemptNumber, 1);
  assert.equal(started.controls.executionRestrictions.disableCopyPaste, true);
  assert.deepEqual(started.controls.allowedLanguages, ["python", "javascript"]);
});
