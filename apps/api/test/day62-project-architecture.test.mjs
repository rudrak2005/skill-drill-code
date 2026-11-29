import test from "node:test";
import assert from "node:assert/strict";
import {
  PROJECT_ARCHITECTURE_VERSION,
  buildProjectArchitecture,
} from "../dist/modules/projects/project-architecture.utils.js";
import { ProjectsService } from "../dist/modules/projects/projects.service.js";

test("Day 62: buildProjectArchitecture returns layers, data flow, flowchart, and DSA-operation mapping", () => {
  const arch = buildProjectArchitecture("lru-cache-engine");
  assert.equal(arch.version, PROJECT_ARCHITECTURE_VERSION);
  assert.equal(arch.slug, "lru-cache-engine");
  assert.ok(arch.layers.length >= 3);
  assert.ok(arch.dataFlow.length >= 3);
  assert.ok(arch.algorithmFlowchart.length >= 4);
  assert.ok(arch.dsaOperationMapping.length >= 3);
});

test("Day 62: ProjectsService getProjectArchitecture and saveProjectArchitecture persist custom notes", async () => {
  const service = new ProjectsService(undefined);
  const blueprints = [];

  service.prisma = {
    dsaProjectBlueprint: {
      findFirst: async ({ where }) =>
        blueprints.find((b) => b.userId === where.userId && b.slug === where.slug) ?? null,
      create: async ({ data }) => {
        const rec = { id: "bp-1", ...data };
        blueprints.push(rec);
        return rec;
      },
      update: async ({ where, data }) => {
        const idx = blueprints.findIndex((b) => b.id === where.id);
        blueprints[idx] = { ...blueprints[idx], ...data };
        return blueprints[idx];
      },
    },
  };

  const saved = await service.saveProjectArchitecture("user-1", "rate-limiter-gateway", {
    overview: "Custom sliding window gateway with strict O(1) eviction.",
    customNotes: "Use monotonic clock in production.",
  });
  assert.equal(saved.architecture.overview, "Custom sliding window gateway with strict O(1) eviction.");

  const loaded = await service.getProjectArchitecture("user-1", "rate-limiter-gateway");
  assert.equal(loaded.architecture.overview, "Custom sliding window gateway with strict O(1) eviction.");
  assert.equal(loaded.savedBlueprintId, "bp-1");
});
