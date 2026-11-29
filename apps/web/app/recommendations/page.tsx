import { RecommendationsClient } from "./recommendations-client";

export const metadata = {
  title: "Recommendations — SkillDrillCode",
  description: "Adaptive DSA problem recommendations tailored to your weak topics, spaced review intervals, and difficulty step-up readiness.",
};

export default function RecommendationsPage() {
  return <RecommendationsClient />;
}
