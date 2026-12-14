import test from "node:test";
import assert from "node:assert/strict";
import {
  computeLevelFromXp,
  evaluateBadgesAndAchievements,
  generateCertificateCode,
} from "../dist/modules/social-gamification/social-gamification.utils.js";
import { SocialGamificationService } from "../dist/modules/social-gamification/social-gamification.service.js";

test("Day 75: computeLevelFromXp, badges, and generateCertificateCode work accurately", () => {
  assert.equal(computeLevelFromXp(0), 1);
  assert.equal(computeLevelFromXp(500), 3);
  assert.match(generateCertificateCode(), /^AA-CERT-[A-F0-9]{8}$/);

  const evalRes = evaluateBadgesAndAchievements({
    xp: 520,
    streak: 4,
    certificatesCount: 1,
  });
  assert.ok(evalRes.badges.includes("Certified Engineer"));
  assert.ok(evalRes.achievements.every((a) => a.unlocked));
});

test("Day 75: SocialGamificationService awards XP, issues certificate, and verifies code", async () => {
  const service = new SocialGamificationService();
  let profile = null;
  const certs = [];

  service.prisma = {
    gamificationProfile: {
      findUnique: async () => profile,
      create: async ({ data }) => {
        profile = { id: "gp-1", ...data };
        return profile;
      },
      update: async ({ data }) => {
        profile = { ...profile, ...data };
        return profile;
      },
    },
    gamificationCertificate: {
      findFirst: async ({ where }) =>
        certs.find(
          (c) =>
            (!where?.userId || c.userId === where.userId) &&
            (!where?.title || c.title === where.title),
        ) ?? null,
      findMany: async () => certs,
      create: async ({ data }) => {
        const rec = { id: `cert-${certs.length + 1}`, ...data, issuedAt: new Date() };
        certs.push(rec);
        return rec;
      },
      findUnique: async ({ where }) =>
        certs.find((c) => c.verificationCode === where.verificationCode) ?? null,
    },
  };

  const issued = await service.issueCertificate("u1", {
    recipientName: "Alice",
    title: "Phase 5 Mastery",
  });
  assert.match(issued.certificate.verificationCode, /^AA-CERT-/);

  const verified = await service.verifyCertificate(issued.certificate.verificationCode);
  assert.equal(verified.valid, true);
  assert.equal(verified.certificate.recipientName, "Alice");
});
