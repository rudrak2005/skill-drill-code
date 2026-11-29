import crypto from "node:crypto";

export const SAAS_BILLING_VERSION = "day81-82-saas-billing-v1";

export type PlanKey = "FREE" | "PRO" | "TEAM" | "ENTERPRISE";

export interface SaasPlanSpec {
  planKey: PlanKey;
  name: string;
  priceCents: number;
  interval: "month";
  isOrgPlan: boolean;
  entitlements: string[];
  usageLimits: {
    aiInterviewsPerMonth: number;
    workspaces: number;
    collaboratorsPerRoom: number;
  };
  defaultFeatureFlags: Record<string, boolean>;
}

export const SAAS_PLAN_CATALOG: SaasPlanSpec[] = [
  {
    planKey: "FREE",
    name: "Starter Free",
    priceCents: 0,
    interval: "month",
    isOrgPlan: false,
    entitlements: ["DSA_PROBLEMS", "SQL_WORKSPACE", "BASIC_VISUALIZER"],
    usageLimits: {
      aiInterviewsPerMonth: 5,
      workspaces: 2,
      collaboratorsPerRoom: 2,
    },
    defaultFeatureFlags: {
      aiInterviewer: true,
      systemDesignScoring: false,
      recruiterPortal: false,
      ssoSaml: false,
    },
  },
  {
    planKey: "PRO",
    name: "Pro Engineer",
    priceCents: 1900,
    interval: "month",
    isOrgPlan: false,
    entitlements: [
      "DSA_PROBLEMS",
      "SQL_WORKSPACE",
      "AI_INTERVIEWER_UNLIMITED",
      "SYSTEM_DESIGN_SCORING",
      "SKILL_PASSPORT_VERIFIED",
    ],
    usageLimits: {
      aiInterviewsPerMonth: 100,
      workspaces: 15,
      collaboratorsPerRoom: 5,
    },
    defaultFeatureFlags: {
      aiInterviewer: true,
      systemDesignScoring: true,
      recruiterPortal: false,
      ssoSaml: false,
    },
  },
  {
    planKey: "TEAM",
    name: "Organization Team",
    priceCents: 4900,
    interval: "month",
    isOrgPlan: true,
    entitlements: [
      "ALL_PRO_FEATURES",
      "ORG_STUDY_GROUPS",
      "RECRUITER_PORTAL",
      "TEAM_ANALYTICS",
    ],
    usageLimits: {
      aiInterviewsPerMonth: 500,
      workspaces: 50,
      collaboratorsPerRoom: 20,
    },
    defaultFeatureFlags: {
      aiInterviewer: true,
      systemDesignScoring: true,
      recruiterPortal: true,
      ssoSaml: false,
    },
  },
  {
    planKey: "ENTERPRISE",
    name: "Enterprise",
    priceCents: 19900,
    interval: "month",
    isOrgPlan: true,
    entitlements: [
      "UNLIMITED_EVERYTHING",
      "RECRUITER_PORTAL",
      "AUDIT_EXPORTS",
      "CUSTOM_SLA",
    ],
    usageLimits: {
      aiInterviewsPerMonth: 9999,
      workspaces: 500,
      collaboratorsPerRoom: 100,
    },
    defaultFeatureFlags: {
      aiInterviewer: true,
      systemDesignScoring: true,
      recruiterPortal: true,
      ssoSaml: true,
    },
  },
];

export function getPlanSpec(planKey: string): SaasPlanSpec {
  return (
    SAAS_PLAN_CATALOG.find((p) => p.planKey === planKey.toUpperCase()) ??
    SAAS_PLAN_CATALOG[0]
  );
}

export function generateInvoiceNumber(): string {
  return `INV-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}
