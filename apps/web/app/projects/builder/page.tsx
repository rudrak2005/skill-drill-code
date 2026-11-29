import type { Metadata } from "next";
import { BuilderClient } from "./builder-client";

export const metadata: Metadata = {
  title: "Project Builder | SkillDrillCode",
  description:
    "Step-by-step DSA project builder with checkpoints, live code run/inspect, and AI code review.",
};

export default function ProjectBuilderPage() {
  return <BuilderClient />;
}
