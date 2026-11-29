import { SkillGraphClient } from "./skill-graph-client";

export const metadata = {
  title: "Skill Graph — SkillDrillCode",
  description: "Adaptive DSA skill graph aggregating topic mastery, difficulty depth, recency, error patterns, and prerequisite relationships.",
};

export default function SkillGraphPage() {
  return <SkillGraphClient />;
}
