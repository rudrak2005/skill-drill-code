import type { Metadata } from "next";
import { RoadmapClient } from "./roadmap-client";

export const metadata: Metadata = {
  title: "Personalized Roadmap | SkillDrillCode",
  description:
    "Tailored interview prep roadmap: multi-stage DSA track, daily dynamic tasks, and real-time interview readiness index.",
};

export default function RoadmapPage() {
  return <RoadmapClient />;
}
