import type { Metadata } from "next";
import { PassportClient } from "./passport-client";

export const metadata: Metadata = {
  title: "Skill Passport | SkillDrillCode",
  description:
    "Unified developer Skill Passport aggregating DSA, programming languages, SQL/DBMS, contests, projects, interview practice, and assessments.",
};

export default function PassportPage() {
  return <PassportClient />;
}
