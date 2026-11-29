import test from "node:test";
import assert from "node:assert/strict";
import { computeJobSkillMatch } from "../dist/modules/career/career.utils.js";
import { CareerService } from "../dist/modules/career/career.service.js";

test("Day 78: computeJobSkillMatch calculates matchPercent, missingSkills, and prep recommendations", () => {
  const res = computeJobSkillMatch({
    requiredSkills: ["TypeScript", "Redis", "System Design", "SQL"],
    currentSkills: ["TypeScript", "SQL"],
    passportOverallScore: 80,
  });

  assert.equal(res.matchedSkills.length, 2);
  assert.deepEqual(res.missingSkills, ["Redis", "System Design"]);
  assert.equal(res.matchPercent, 56);
  assert.equal(res.recommendations.length, 2);
  assert.equal(res.recommendations[0].route, "/system-design");
});

test("Day 78: CareerService analyzeSkillMatch links Skill Passport and persists snapshot", async () => {
  const service = new CareerService();
  let savedSnap = null;

  service.prisma = {
    jobPosting: {
      findUnique: async () => ({
        id: "job-1",
        title: "Backend Engineer",
        company: "Stripe",
        skillsJson: ["DSA", "SQL", "Redis"],
      }),
    },
    skillPassport: {
      findUnique: async () => ({
        overallScore: 85,
        verificationCode: "AA-PASS-1234",
        shareSlug: "alice-dev",
      }),
    },
    problemSubmission: { count: async () => 5 },
    sqlSubmission: { count: async () => 2 },
    dbmsScenarioAttempt: { count: async () => 0 },
    systemDesignCanvas: { count: async () => 0 },
    dsaProjectBlueprint: { count: async () => 0 },
    jobSkillGapSnapshot: {
      create: async ({ data }) => {
        savedSnap = { id: "snap-1", ...data };
        return savedSnap;
      },
    },
  };

  const result = await service.analyzeSkillMatch("u1", "job-1");
  assert.equal(result.passport.verificationCode, "AA-PASS-1234");
  assert.ok(result.match.matchedSkills.includes("DSA"));
  assert.ok(result.match.matchedSkills.includes("SQL"));
  assert.equal(savedSnap.passportLinked, true);
});
