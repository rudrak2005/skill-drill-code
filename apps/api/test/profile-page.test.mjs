import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDefaultHandle,
  evaluateProfileAchievements,
  mapDifficultyToBucket,
  sanitizeHandle,
} from "../dist/modules/profile/profile.utils.js";

test("Profile: difficulty mapping into Easy / Medium / Hard buckets", () => {
  assert.equal(mapDifficultyToBucket("ROOKIE"), "Easy");
  assert.equal(mapDifficultyToBucket("CORE"), "Medium");
  assert.equal(mapDifficultyToBucket("ELITE"), "Medium");
  assert.equal(mapDifficultyToBucket("APEX"), "Hard");
  assert.equal(mapDifficultyToBucket("QUANTUM"), "Hard");
});

test("Profile: handle sanitization and default handle generation", () => {
  assert.equal(sanitizeHandle("Rudra Pratap!"), "rudra-pratap");
  assert.equal(
    buildDefaultHandle("Rudra", "12345678-aaaa-bbbb-cccc-1234567890ab"),
    "rudra-123456",
  );
});

test("Profile: achievements unlock only when genuine conditions are met", () => {
  const zeroUser = evaluateProfileAchievements({
    solvedCount: 0,
    currentStreak: 0,
    maxStreak: 0,
    activeDays: 0,
    contestsParticipated: 0,
    bestContestRank: null,
    highestRating: 1200,
    topicsAttempted: 0,
    dpSolved: 0,
    graphSolved: 0,
    languagesCount: 0,
    firstSolvedAt: null,
  });
  assert.equal(zeroUser.filter((a) => a.unlocked).length, 0);

  const activeUser = evaluateProfileAchievements({
    solvedCount: 55,
    currentStreak: 7,
    maxStreak: 7,
    activeDays: 100,
    contestsParticipated: 2,
    bestContestRank: 5,
    highestRating: 1450,
    topicsAttempted: 6,
    dpSolved: 12,
    graphSolved: 3,
    languagesCount: 3,
    firstSolvedAt: "2026-11-01T00:00:00Z",
  });

  const unlockedIds = new Set(
    activeUser.filter((a) => a.unlocked).map((a) => a.id),
  );
  assert.ok(unlockedIds.has("first-solve"));
  assert.ok(unlockedIds.has("fifty-solves"));
  assert.ok(!unlockedIds.has("hundred-solves"));
  assert.ok(unlockedIds.has("streak-7"));
  assert.ok(unlockedIds.has("active-100"));
  assert.ok(unlockedIds.has("first-contest"));
  assert.ok(unlockedIds.has("top-10-finish"));
  assert.ok(unlockedIds.has("rating-1400"));
  assert.ok(unlockedIds.has("dsa-explorer"));
  assert.ok(unlockedIds.has("dp-specialist"));
  assert.ok(!unlockedIds.has("graph-master"));
  assert.ok(unlockedIds.has("multi-lang"));
});
