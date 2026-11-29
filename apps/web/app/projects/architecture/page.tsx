import type { Metadata } from "next";
import { ArchitectureClient } from "./architecture-client";

export const metadata: Metadata = {
  title: "Project Architecture | SkillDrillCode",
  description:
    "Inspect layered system architecture, data flow, algorithm flowchart, and DSA-operation complexity mapping.",
};

export default function ProjectArchitecturePage() {
  return <ArchitectureClient />;
}
