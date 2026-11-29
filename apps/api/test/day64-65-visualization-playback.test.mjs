import test from "node:test";
import assert from "node:assert/strict";
import {
  VISUALIZATION_PLAYBACK_VERSION,
  generateExecutionTrace,
} from "../dist/modules/playback/playback.utils.js";
import { PlaybackService } from "../dist/modules/playback/playback.service.js";

test("Day 64/65: generateExecutionTrace builds step frames, counters, and complexity metrics", () => {
  const bs = generateExecutionTrace({
    algorithmKey: "binary-search",
    inputData: { array: [10, 20, 30, 40, 50], target: 40 },
  });
  assert.equal(bs.algorithmKey, "binary-search");
  assert.ok(bs.frames.length >= 3);
  assert.equal(bs.metrics.timeComplexity, "O(log N)");
  assert.ok(bs.metrics.comparisons >= 1);

  const sort = generateExecutionTrace({
    algorithmKey: "bubble-sort",
    inputData: { array: [5, 1, 4, 2] },
  });
  assert.equal(sort.algorithmKey, "bubble-sort");
  assert.ok(sort.metrics.swaps >= 1);
  assert.deepEqual(sort.frames[sort.frames.length - 1].arrayState, [1, 2, 4, 5]);
});

test("Day 64/65: PlaybackService generates, persists, lists, and retrieves traces", async () => {
  const service = new PlaybackService();
  const store = [];

  service.prisma = {
    codePlaybackTrace: {
      create: async ({ data }) => {
        const rec = { id: `tr-${store.length + 1}`, ...data, createdAt: new Date() };
        store.push(rec);
        return rec;
      },
      findMany: async ({ where }) => store.filter((t) => t.userId === where.userId),
      findFirst: async ({ where }) =>
        store.find((t) => t.id === where.id && t.userId === where.userId) ?? null,
    },
  };

  const generated = await service.generateAndSaveTrace("user-1", {
    algorithmKey: "sliding-window",
    inputData: { array: [2, 6, 1, 8, 3], windowSize: 2 },
  });
  assert.equal(generated.version, VISUALIZATION_PLAYBACK_VERSION);
  assert.ok(generated.trace.framesJson.length > 2);

  const list = await service.listTraces("user-1");
  assert.equal(list.traces.length, 1);

  const fetched = await service.getTrace("tr-1", "user-1");
  assert.equal(fetched.trace.algorithmKey, "sliding-window");
});
