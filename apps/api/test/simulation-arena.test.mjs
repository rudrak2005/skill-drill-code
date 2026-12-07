import assert from "node:assert/strict";
import test from "node:test";

import {
  DIFFICULTY_SCORE_POINTS,
  INITIAL_SIMULATION_CONTESTS,
  loadAllSim150Problems,
} from "../dist/modules/simulation-arena/simulation-arena.seed.js";

test("Simulation Arena: all 150 SIM-150 problems, 6 difficulty tiers, and visual diagrams are loaded", () => {
  const all = loadAllSim150Problems();
  assert.equal(all.length, 150);
  const diffs = new Set(all.map((p) => p.difficulty));
  for (const tier of ["ROOKIE", "CORE", "ELITE", "APEX", "QUANTUM", "MINDBEND"]) {
    assert.ok(diffs.has(tier), `Missing tier ${tier}`);
  }
  const withDiagrams = all.filter((p) => Boolean(p.diagramSpec));
  assert.ok(withDiagrams.length >= 20);
});

test("Simulation Arena: high-level Apex/Quantum/Mindbend contests are configured", () => {
  assert.ok(INITIAL_SIMULATION_CONTESTS.length >= 2);
  for (const c of INITIAL_SIMULATION_CONTESTS) {
    assert.ok(c.problemCodes.length >= 4);
    assert.ok(c.durationMinutes >= 120);
  }
  assert.ok(DIFFICULTY_SCORE_POINTS.MINDBEND > DIFFICULTY_SCORE_POINTS.ROOKIE);
});
