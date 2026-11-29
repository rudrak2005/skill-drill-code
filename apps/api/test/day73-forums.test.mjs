import test from "node:test";
import assert from "node:assert/strict";
import {
  extractMentions,
  toggleReaction,
} from "../dist/modules/community/community.utils.js";
import { CommunityService } from "../dist/modules/community/community.service.js";

test("Day 73: extractMentions and toggleReaction parse @mentions and toggle reactions", () => {
  assert.deepEqual(extractMentions("Thanks @alice and @bob_dev!"), ["alice", "bob_dev"]);
  const r1 = toggleReaction({ like: [], helpful: [] }, "like", "u1");
  assert.deepEqual(r1.like, ["u1"]);
  const r2 = toggleReaction(r1, "like", "u1");
  assert.deepEqual(r2.like, []);
});

test("Day 73: CommunityService handles forum posts, replies, accept answer, report, and user blocking", async () => {
  const service = new CommunityService();
  const posts = [];
  const blocks = [];

  service.prisma = {
    forumPost: {
      create: async ({ data }) => {
        const rec = { id: `fp-${posts.length + 1}`, ...data, createdAt: new Date() };
        posts.push(rec);
        return rec;
      },
      findMany: async () => posts.filter((p) => p.moderationStatus !== "HIDDEN"),
      findUnique: async ({ where }) => posts.find((p) => p.id === where.id) ?? null,
      update: async ({ where, data }) => {
        const idx = posts.findIndex((p) => p.id === where.id);
        posts[idx] = { ...posts[idx], ...data };
        return posts[idx];
      },
    },
    userBlock: {
      findMany: async ({ where }) => blocks.filter((b) => b.blockerId === where.blockerId),
      upsert: async ({ create }) => {
        blocks.push(create);
        return create;
      },
    },
  };

  const created = await service.createForumPost("u1", "Alice", {
    title: "Best cache eviction?",
    body: "LRU vs LFU for API gateway",
    tags: ["system-design"],
  });

  const replied = await service.addForumReply("fp-1", "u2", "Bob", "Hey @alice use LRU + TTL.");
  assert.deepEqual(replied.reply.mentions, ["alice"]);

  const accepted = await service.acceptReply("fp-1", replied.reply.id, "u1");
  assert.equal(accepted.post.acceptedReplyId, replied.reply.id);

  await service.blockUser("u1", "u2");
  const listed = await service.listForumPosts("u1");
  assert.equal(listed.posts[0].repliesJson.length, 0);
});
