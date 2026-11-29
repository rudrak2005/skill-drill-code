import type { Metadata } from "next";
import { SqlWorkspaceClient } from "./sql-workspace-client";

export const metadata: Metadata = {
  title: "SQL Workspace | SkillDrillCode",
  description:
    "Interactive SQL sandbox workspace with schema explorer, query execution, result validation, and query plan performance checks.",
};

export default function SqlWorkspacePage() {
  return <SqlWorkspaceClient />;
}
