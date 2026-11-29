import type { Metadata } from "next";
import { RecruiterClient } from "./recruiter-client";

export const metadata: Metadata = {
  title: "Recruiter Platform | SkillDrillCode",
  description:
    "Manage recruiter organization, team permissions, verified Skill Passport candidate search, and custom assessments.",
};

export default function RecruiterPage() {
  return <RecruiterClient />;
}
