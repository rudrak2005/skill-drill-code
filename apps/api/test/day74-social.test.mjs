import test from "node:test";
import assert from "node:assert/strict";
import { SocialGamificationService } from "../dist/modules/social-gamification/social-gamification.service.js";
import { SOCIAL_GAMIFICATION_VERSION } from "../dist/modules/social-gamification/social-gamification.utils.js";

test("Day 74: SocialGamificationService handles follow/unfollow, org follow, and visibility-filtered sharing", async () => {
  const service = new SocialGamificationService();
  const follows = [];
  const activities = [];

  service.prisma = {
    socialFollow: {
      findMany: async ({ where }) =>
        follows.filter((f) => f.followerId === where.followerId),
      findUnique: async ({ where }) =>
        follows.find(
          (f) =>
            f.followerId === where.followerId_targetType_targetId.followerId &&
            f.targetType === where.followerId_targetType_targetId.targetType &&
            f.targetId === where.followerId_targetType_targetId.targetId,
        ) ?? null,
      create: async ({ data }) => {
        const rec = { id: `fol-${follows.length + 1}`, ...data };
        follows.push(rec);
        return rec;
      },
      delete: async ({ where }) => {
        const idx = follows.findIndex((f) => f.id === where.id);
        if (idx >= 0) follows.splice(idx, 1);
      },
    },
    socialActivity: {
      findMany: async () => activities,
      create: async ({ data }) => {
        const rec = { id: `act-${activities.length + 1}`, ...data, createdAt: new Date() };
        activities.push(rec);
        return rec;
      },
    },
  };

  const orgFollow = await service.toggleFollow("u1", {
    targetType: "ORG",
    targetId: "org-algoarena",
    targetName: "AlgoArena Engineering",
  });
  assert.equal(orgFollow.version, SOCIAL_GAMIFICATION_VERSION);
  assert.equal(orgFollow.following, true);

  await service.shareActivity("u2", "Bob", {
    kind: "PROJECT_SHARE",
    title: "Built LRU Cache",
    visibility: "PRIVATE",
  });
  await service.shareActivity("u2", "Bob", {
    kind: "ACHIEVEMENT_SHARE",
    title: "Solved 100 Problems",
    visibility: "PUBLIC",
  });

  const feed = await service.getSocialFeed("u1");
  assert.equal(feed.activities.length, 1);
  assert.equal(feed.activities[0].title, "Solved 100 Problems");
});
