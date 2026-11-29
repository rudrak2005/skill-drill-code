import type { Metadata } from "next";
import { SystemDesignClient } from "./system-design-client";

export const metadata: Metadata = {
  title: "System Design Canvas | SkillDrillCode",
  description:
    "Interactive System Design architecture canvas with client, load balancer, API, service, DB, cache, queue, storage, search, external provider, and monitoring components.",
};

export default function SystemDesignPage() {
  return <SystemDesignClient />;
}
