import type { Metadata } from "next";
import { GamificationClient } from "./gamification-client";

export const metadata: Metadata = {
  title: "Gamification & Certificates | SkillDrillCode",
  description:
    "Track streaks, XP, levels, badges, achievements, and issue or verify SkillDrillCode certificates.",
};

export default function GamificationPage() {
  return <GamificationClient />;
}
