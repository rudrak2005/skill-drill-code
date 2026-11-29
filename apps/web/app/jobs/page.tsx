import type { Metadata } from "next";
import { JobsClient } from "./jobs-client";

export const metadata: Metadata = {
  title: "Job Board & Applications | SkillDrillCode",
  description:
    "Search engineering jobs and internships by location, work mode, and skills, and track saved jobs and application statuses.",
};

export default function JobsPage() {
  return <JobsClient />;
}
