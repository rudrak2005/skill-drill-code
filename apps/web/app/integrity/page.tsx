import type { Metadata } from "next";
import { IntegrityClient } from "./integrity-client";

export const metadata: Metadata = {
  title: "Clipboard Controls & Anti-Cheat | SkillDrillCode",
  description:
    "Configure practice/contest/assessment clipboard policies, audit events, and run anti-cheat similarity, timing, and multi-account review.",
};

export default function IntegrityPage() {
  return <IntegrityClient />;
}
