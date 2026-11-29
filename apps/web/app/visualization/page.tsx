import type { Metadata } from "next";
import { VisualizationClient } from "./visualization-client";

export const metadata: Metadata = {
  title: "Algorithm Visualization & Code Playback | SkillDrillCode",
  description:
    "Animated algorithm visualization with complexity counters and step-by-step code playback timeline, variable inspector, and replay.",
};

export default function VisualizationPage() {
  return <VisualizationClient />;
}
