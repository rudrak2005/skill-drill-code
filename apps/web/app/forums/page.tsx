import type { Metadata } from "next";
import { ForumsClient } from "./forums-client";

export const metadata: Metadata = {
  title: "Community Forums | SkillDrillCode",
  description:
    "Technical discussions with tags, replies, @mentions, reactions, accepted answers, reporting, moderation, and user blocking.",
};

export default function ForumsPage() {
  return <ForumsClient />;
}
