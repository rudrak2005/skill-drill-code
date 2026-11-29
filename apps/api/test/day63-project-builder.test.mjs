import test from "node:test";
import assert from "node:assert/strict";
import {
  PROJECT_BUILDER_VERSION,
  executeBuilderCode,
  getBuilderSpecForProject,
} from "../dist/modules/projects/project-builder.utils.js";
import { ProjectsService } from "../dist/modules/projects/projects.service.js";

test("Day 63: executeBuilderCode runs step code and verifies checkpoint assertions", () => {
  const spec = getBuilderSpecForProject("lru-cache-engine");
  assert.equal(spec.version, PROJECT_BUILDER_VERSION);
  assert.equal(spec.steps.length, 3);

  const step2 = spec.steps[1];
  const result = executeBuilderCode(step2.starterCode, step2.sampleTestCode);
  assert.equal(result.passed, true);
  assert.ok(result.logs.length > 0);
});

test("Day 63: ProjectsService manages build checkpoints and runAndReviewStep", async () => {
  const service = new ProjectsService(undefined);
  const sessions = new Map();

  service.prisma = {
    projectBuildSession: {
      findUnique: async ({ where }) =>
        sessions.get(`${where.userId_projectSlug.userId}:${where.userId_projectSlug.projectSlug}`) ?? null,
      create: async ({ data }) => {
        const rec = { id: "build-1", ...data };
        sessions.set(`${data.userId}:${data.projectSlug}`, rec);
        return rec;
      },
      update: async ({ where, data }) => {
        for (const [k, v] of sessions.entries()) {
          if (v.id === where.id) {
            const updated = { ...v, ...data };
            sessions.set(k, updated);
            return updated;
          }
        }
        return null;
      },
    },
  };

  const initial = await service.getBuilderSession("user-1", "lru-cache-engine");
  assert.equal(initial.session.status, "IN_PROGRESS");

  const runRes = await service.runAndReviewStep("user-1", "lru-cache-engine", {
    stepIndex: 1,
    code: initial.spec.steps[1].starterCode,
  });
  assert.equal(runRes.runResult.passed, true);
  assert.equal(runRes.aiReview.verdict, "READY");
  assert.ok(runRes.session.completedStepsJson.includes(1));

  const cp = await service.saveBuilderCheckpoint("user-1", "lru-cache-engine", {
    stepIndex: 0,
    code: initial.spec.steps[0].starterCode,
    markCompleted: true,
  });
  assert.ok(cp.session.completedStepsJson.includes(0));
});
