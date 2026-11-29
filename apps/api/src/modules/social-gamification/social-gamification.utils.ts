import crypto from "node:crypto";

export const SOCIAL_GAMIFICATION_VERSION = "day74-75-social-gamification-v1";

export const SUGGESTED_ORGS = [
  { id: "org-algoarena", name: "SkillDrillCode Engineering" },
  { id: "org-systems-guild", name: "Distributed Systems Guild" },
  { id: "org-open-dsa", name: "Open DSA Collective" },
];

export function computeLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.max(0, xp) / 250) + 1);
}

export function evaluateBadgesAndAchievements(input: {
  xp: number;
  streak: number;
  certificatesCount: number;
}): {
  badges: string[];
  achievements: Array<{ key: string; title: string; unlocked: boolean }>;
} {
  const badges: string[] = ["Starter"];
  if (input.xp >= 100) badges.push("XP Climber");
  if (input.xp >= 500) badges.push("Systems Builder");
  if (input.streak >= 3) badges.push("Streak Keeper");
  if (input.certificatesCount >= 1) badges.push("Certified Engineer");

  const achievements = [
    {
      key: "xp-100",
      title: "Earn 100+ XP across SkillDrillCode",
      unlocked: input.xp >= 100,
    },
    {
      key: "xp-500",
      title: "Reach 500 XP (Level 3+)",
      unlocked: input.xp >= 500,
    },
    {
      key: "streak-3",
      title: "Maintain a 3-day learning streak",
      unlocked: input.streak >= 3,
    },
    {
      key: "cert-1",
      title: "Earn & verify an SkillDrillCode Certificate",
      unlocked: input.certificatesCount >= 1,
    },
  ];

  return { badges, achievements };
}

export function generateCertificateCode(): string {
  return `AA-CERT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}
