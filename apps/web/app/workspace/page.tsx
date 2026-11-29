import type { Metadata } from "next";
import { WorkspaceClient } from "./workspace-client";

export const metadata: Metadata = {
  title: "Browser Workspace IDE | SkillDrillCode",
  description:
    "Multi-file browser workspace IDE with file tree, build/run worker, runtime logs, live preview, and interactive terminal.",
};

export default function WorkspacePage() {
  return <WorkspaceClient />;
}
