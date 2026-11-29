import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PASSPORT_VISIBILITY_VERSION,
  computePassportAchievements,
  generateShareSlug,
  generateVerificationCode,
} from "../dist/modules/passport/passport.utils.js";
import { PassportService } from "../dist/modules/passport/passport.service.js";

test("Day 55 Passport Visibility is versioned", () => {
  assert.equal(PASSPORT_VISIBILITY_VERSION, "day55-passport-visibility-v1");
});

test("computePassportAchievements evaluates earned milestones across pillars", () => {
  const achievements = computePassportAchievements({
    dsaSolvedCount: 5,
    avgTopicMastery: 65,
    languages: [
      { language: "python", submissions: 3, accepted: 2, acceptanceRatePercent: 67 },
      { language: "cpp", submissions: 2, accepted: 1, acceptanceRatePercent: 50 },
    ],
    sqlSolvedCount: 1,
    dbmsMasteredCount: 1,
    contestsParticipated: 1,
    projectsCount: 1,
    interviewReadinessScore: 60,
    assessmentsCompletedCount: 1,
    avgAssessmentScorePercent: 80,
  });

  assert.equal(achievements.length, 7);
  assert.ok(achievements.every((a) => a.earned === true));
});

test("generateVerificationCode and generateShareSlug return valid formats", () => {
  const code = generateVerificationCode();
  const slug = generateShareSlug("Rudraksh Kumar");

  assert.ok(code.startsWith("AA-PASS-"));
  assert.ok(slug.startsWith("rudraksh-kumar-"));
});

test("PassportService getPublicPassportBySlug rejects private passports and verifyPassportByCode verifies valid code", async () => {
  const service = new PassportService();

  service.prisma = {
    skillPassport: {
      async findUnique({ where }) {
        if (where.shareSlug === "private-slug") {
          return { isPublic: false, user: { displayName: "Dev", profile: null } };
        }
        if (where.shareSlug === "public-slug") {
          return {
            isPublic: true,
            headline: "Backend Engineer",
            summaryBio: "Builds systems",
            verificationCode: "AA-PASS-123456",
            overallScore: 82,
            lastSyncedAt: new Date(),
            achievementsJson: [{ id: "a1", earned: true }],
            certificatesJson: [{ id: "c1", title: "AWS SAA" }],
            snapshotJson: {},
            user: { displayName: "Rudra", profile: null },
          };
        }
        if (where.verificationCode === "AA-PASS-123456") {
          return {
            verificationCode: "AA-PASS-123456",
            headline: "Backend Engineer",
            overallScore: 82,
            isPublic: true,
            shareSlug: "public-slug",
            achievementsJson: [{ earned: true }],
            certificatesJson: [{ id: "c1" }],
            lastSyncedAt: new Date(),
            user: { displayName: "Rudra" },
          };
        }
        return null;
      },
    },
  };

  await assert.rejects(() => service.getPublicPassportBySlug("private-slug"));

  const pub = await service.getPublicPassportBySlug("public-slug");
  assert.equal(pub.identity.username, "Rudra");
  assert.equal(pub.verificationCode, "AA-PASS-123456");

  const verified = await service.verifyPassportByCode("aa-pass-123456");
  assert.equal(verified.verified, true);
  assert.equal(verified.holderName, "Rudra");
});
