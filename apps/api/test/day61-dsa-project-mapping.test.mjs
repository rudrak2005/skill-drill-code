import test from "node:test";
import assert from "node:assert/strict";
import {
  DSA_CONCEPT_PROJECT_CATALOG,
  DSA_PROJECT_MAPPING_VERSION,
  buildDeterministicProjectExplanation,
  mapConceptsToProjects,
} from "../dist/modules/projects/projects.utils.js";
import { ProjectsService } from "../dist/modules/projects/projects.service.js";

test("Day 61: catalog covers Foundation, Intermediate, and Production project levels", () => {
  assert.equal(DSA_PROJECT_MAPPING_VERSION, "day61-dsa-project-mapping-v1");
  const levels = new Set(DSA_CONCEPT_PROJECT_CATALOG.map((p) => p.level));
  assert.ok(levels.has("FOUNDATION"));
  assert.ok(levels.has("INTERMEDIATE"));
  assert.ok(levels.has("PRODUCTION"));
});

test("Day 61: mapConceptsToProjects ranks matching DSA concepts highest", () => {
  const ranked = mapConceptsToProjects({
    concepts: ["Trie", "Heap"],
    level: "FOUNDATION",
  });
  assert.equal(ranked[0].slug, "autocomplete-search-trie");
  assert.ok(ranked[0].matchScore >= 70);
  assert.ok(ranked[0].matchedConcepts.includes("Trie"));

  const explanation = buildDeterministicProjectExplanation({
    project: ranked[0],
    concepts: ["Trie", "Heap"],
    goal: "Master prefix search",
  });
  assert.ok(explanation.includes("Autocomplete Search Trie"));
});

test("Day 61: ProjectsService getConceptProjectMapping, recommendProject, and saveProjectBlueprint", async () => {
  const service = new ProjectsService(undefined);
  const store = [];

  service.prisma = {
    dsaProjectBlueprint: {
      findMany: async ({ where }) => store.filter((b) => b.userId === where.userId),
      create: async ({ data }) => {
        const created = { id: `bp-${store.length + 1}`, ...data, updatedAt: new Date() };
        store.push(created);
        return created;
      },
    },
  };

  const rec = await service.recommendProject("user-1", {
    concepts: ["Topological Sort", "BFS"],
    level: "INTERMEDIATE",
    goal: "Build a CI workflow engine",
  });
  assert.equal(rec.version, DSA_PROJECT_MAPPING_VERSION);
  assert.equal(rec.recommended.slug, "task-dependency-scheduler");
  assert.ok(rec.recommended.aiExplanation.length > 20);

  const saved = await service.saveProjectBlueprint("user-1", {
    slug: rec.recommended.slug,
    title: rec.recommended.title,
    level: rec.recommended.level,
    dsaConcepts: rec.recommended.dsaConcepts,
    aiExplanation: rec.recommended.aiExplanation,
  });
  assert.equal(saved.blueprint.slug, "task-dependency-scheduler");

  const mapping = await service.getConceptProjectMapping("user-1", {
    level: "INTERMEDIATE",
  });
  assert.equal(mapping.savedBlueprints.length, 1);
  assert.ok(mapping.catalog.every((c) => c.level === "INTERMEDIATE"));
});
