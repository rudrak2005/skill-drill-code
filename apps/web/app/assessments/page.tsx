import type { Metadata } from "next";
import { AssessmentsClient } from "./assessments-client";

export const metadata: Metadata = {
  title: "Assessment Builder | SkillDrillCode",
  description:
    "Create and preview technical assessments with balanced DSA and SQL question selection, topic/difficulty distribution, and duration budgeting.",
};

export default function AssessmentsPage() {
  return <AssessmentsClient />;
}
