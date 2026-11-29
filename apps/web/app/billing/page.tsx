import type { Metadata } from "next";
import { BillingClient } from "./billing-client";

export const metadata: Metadata = {
  title: "SaaS Plans & Billing | SkillDrillCode",
  description:
    "Manage SaaS plans, entitlements, usage limits, feature flags, invoices, refunds, and billing audit logs.",
};

export default function BillingPage() {
  return <BillingClient />;
}
