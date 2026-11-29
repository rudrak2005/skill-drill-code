import test from "node:test";
import assert from "node:assert/strict";
import {
  COMMUNITY_VERSION,
  computeGroupLeaderboard,
  generateGroupInviteCode,
} from "../dist/modules/community/community.utils.js";
import { CommunityService } from "../dist/modules/community/community.service.js";

test("Day 72: generateGroupInviteCode and computeGroupLeaderboard rank members by points", () => {
  assert.equal(COMMUNITY_VERSION, "day72-73-community-v1");
  assert.match(generateGroupInviteCode(), /^SG-[A-F0-9]{6}$/);

  const ranked = computeGroupLeaderboard([
    { userId: "u1", displayName: "A", role: "OWNER", points: 50, completedChallenges: [], joinedAt: "" },
    { userId: "u2", displayName: "B", role: "MEMBER", points: 150, completedChallenges: [], joinedAt: "" },
  ]);
  assert.equal(ranked[0].userId, "u2");
});

test("Day 72: CommunityService creates study group, joins member, and updates challenge leaderboard", async () => {
  const service = new CommunityService();
  let groupRec = null;

  service.prisma = {
    studyGroup: {
      create: async ({ data }) => {
        groupRec = { id: "sg-1", ...data };
        return groupRec;
      },
      findUnique: async () => groupRec,
      update: async ({ data }) => {
        groupRec = { ...groupRec, ...data };
        return groupRec;
      },
      findMany: async () => (groupRec ? [groupRec] : []),
    },
  };

  const created = await service.createStudyGroup("u1", "Alice", {
    name: "System Design Pod",
  });
  assert.equal(created.group.membersJson.length, 1);

  const joined = await service.joinStudyGroup(created.group.inviteCode, "u2", "Bob");
  assert.equal(joined.group.membersJson.length, 2);

  const prog = await service.completeGroupChallenge("sg-1", "u2", "ch-1");
  assert.equal(prog.group.leaderboard[0].userId, "u2");
  assert.equal(prog.group.leaderboard[0].points, 100);
});
