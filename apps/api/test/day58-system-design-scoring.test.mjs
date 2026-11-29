import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SYSTEM_DESIGN_SCORING_VERSION,
  SYSTEM_DESIGN_DIMENSIONS,
  computeDeterministicSystemScore,
  DEFAULT_CANVAS_NODES,
  DEFAULT_CANVAS_EDGES,
} from "../dist/modules/system-design/system-design.utils.js";
import { SystemDesignService } from "../dist/modules/system-design/system-design.service.js";

test("Day 58 System Design Scoring is versioned and covers all 12 dimensions", () => {
  assert.equal(SYSTEM_DESIGN_SCORING_VERSION, "day58-system-design-scoring-v1");
  assert.equal(SYSTEM_DESIGN_DIMENSIONS.length, 12);
});

test("computeDeterministicSystemScore scores all 12 dimensions and identifies strengths/gaps", () => {
  const scorecard = computeDeterministicSystemScore({
    title: "URL Shortener",
    designBrief: "100M DAU, <50ms p95 latency",
    notesText: "REST APIs with rate limit, HTTPS, SQL sharding, Redis TTL cache, Kafka DLQ, trade-offs on consistency vs availability.",
    nodes: DEFAULT_CANVAS_NODES,
    edges: DEFAULT_CANVAS_EDGES,
    groups: [{ id: "g1", title: "Core", x: 0, y: 0, width: 300, height: 200 }],
  });

  assert.ok(scorecard.overallScore >= 65, `Expected >= 65, got ${scorecard.overallScore}`);
  for (const dim of SYSTEM_DESIGN_DIMENSIONS) {
    assert.ok(typeof scorecard.dimensionScores[dim] === "number");
  }
  assert.ok(scorecard.strengths.length > 0);
});

test("SystemDesignService scoreCanvas persists evaluation in DB", async () => {
  const service = new SystemDesignService(undefined);
  let savedEval = null;

  service.prisma = {
    systemDesignCanvas: {
      async findFirst() {
        return {
          id: "canv-1",
          userId: "u1",
          title: "Web App",
          notesText: "Requirements and caching trade-offs.",
          nodesJson: DEFAULT_CANVAS_NODES,
          edgesJson: DEFAULT_CANVAS_EDGES,
          groupsJson: [],
        };
      },
    },
    systemDesignEvaluation: {
      async create({ data }) {
        savedEval = { id: "eval-1", ...data };
        return savedEval;
      },
    },
  };

  const res = await service.scoreCanvas("canv-1", "u1", "Design a scalable API");
  assert.equal(res.version, SYSTEM_DESIGN_SCORING_VERSION);
  assert.ok(res.evaluation.overallScore > 0);
  assert.equal(res.evaluation.providerUsed, "deterministic-fallback");
});
