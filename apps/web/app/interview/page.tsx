import type { Metadata } from "next";
import { InterviewClient } from "./interview-client";

export const metadata: Metadata = {
  title: "AI Interviewer | SkillDrillCode",
  description:
    "Multi-turn AI technical interviewer with clarification, follow-up, pushback, trade-offs, and structured hire-signal report.",
};

export default function InterviewPage() {
  return <InterviewClient />;
}
