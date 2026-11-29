import type { Metadata } from "next";
import { ProjectsClient } from "./projects-client";

export const metadata: Metadata = {
  title: "DSA to Project Mapping | SkillDrillCode",
  description:
    "Map DSA concepts to Foundation, Intermediate, and Production engineering projects with AI recommendations and explanations.",
};

export default function ProjectsPage() {
  return <ProjectsClient />;
}
