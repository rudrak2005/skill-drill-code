import type { Metadata } from "next";
import { SocialClient } from "./social-client";

export const metadata: Metadata = {
  title: "Social Feed & Following | SkillDrillCode",
  description:
    "Follow peers and organizations, control activity visibility, and share projects or achievements.",
};

export default function SocialPage() {
  return <SocialClient />;
}
