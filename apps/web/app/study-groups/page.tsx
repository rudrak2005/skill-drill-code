import type { Metadata } from "next";
import { StudyGroupsClient } from "./study-groups-client";

export const metadata: Metadata = {
  title: "Study Groups | SkillDrillCode",
  description:
    "Create or join DSA & System Design study groups with shared roadmaps, challenges, progress tracking, and leaderboards.",
};

export default function StudyGroupsPage() {
  return <StudyGroupsClient />;
}
