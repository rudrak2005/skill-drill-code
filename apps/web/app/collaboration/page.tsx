import type { Metadata } from "next";
import { CollaborationClient } from "./collaboration-client";

export const metadata: Metadata = {
  title: "Live Collaboration | SkillDrillCode",
  description:
    "Real-time collaborative code editor with live participant presence, cursor tracking, permissions, and persistent rooms.",
};

export default function CollaborationPage() {
  return <CollaborationClient />;
}
