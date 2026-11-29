import test from "node:test";
import assert from "node:assert/strict";
import {
  SAAS_BILLING_VERSION,
  SAAS_PLAN_CATALOG,
  getPlanSpec,
} from "../dist/modules/billing/billing.utils.js";
import { BillingService } from "../dist/modules/billing/billing.service.js";

test("Day 81: SAAS_PLAN_CATALOG includes Free, Pro, Team, and Enterprise org plans", () => {
  assert.equal(SAAS_BILLING_VERSION, "day81-82-saas-billing-v1");
  assert.equal(SAAS_PLAN_CATALOG.length, 4);
  assert.equal(getPlanSpec("TEAM").isOrgPlan, true);
});

test("Day 82: BillingService handles idempotent subscribe, refunds, and deduplicated webhooks", async () => {
  const service = new BillingService();
  let subRec = null;
  const invoices = [];
  const webhooks = [];
  const audits = [];

  service.prisma = {
    saasSubscription: {
      findUnique: async () => subRec,
      create: async ({ data }) => {
        subRec = { id: "sub-1", ...data };
        return subRec;
      },
      update: async ({ data }) => {
        subRec = { ...subRec, ...data };
        return subRec;
      },
    },
    billingInvoice: {
      findUnique: async ({ where }) =>
        invoices.find((i) => i.idempotencyKey === where.idempotencyKey) ?? null,
      findFirst: async ({ where }) =>
        invoices.find((i) => i.id === where.id) ?? null,
      findMany: async () => invoices,
      create: async ({ data }) => {
        const rec = { id: `inv-${invoices.length + 1}`, ...data, createdAt: new Date() };
        invoices.push(rec);
        return rec;
      },
      update: async ({ where, data }) => {
        const idx = invoices.findIndex((i) => i.id === where.id);
        invoices[idx] = { ...invoices[idx], ...data };
        return invoices[idx];
      },
    },
    billingWebhookEvent: {
      findUnique: async ({ where }) =>
        webhooks.find((w) => w.eventId === where.eventId) ?? null,
      create: async ({ data }) => {
        const rec = { id: `wh-${webhooks.length + 1}`, ...data };
        webhooks.push(rec);
        return rec;
      },
    },
    billingAuditLog: {
      findMany: async () => audits,
      create: async ({ data }) => {
        const rec = { id: `aud-${audits.length + 1}`, ...data };
        audits.push(rec);
        return rec;
      },
    },
  };

  const first = await service.subscribeToPlan("u1", {
    planKey: "PRO",
    idempotencyKey: "idem-123",
  });
  assert.equal(first.idempotentReplay, false);
  assert.equal(first.subscription.planKey, "PRO");

  const replay = await service.subscribeToPlan("u1", {
    planKey: "PRO",
    idempotencyKey: "idem-123",
  });
  assert.equal(replay.idempotentReplay, true);
  assert.equal(invoices.length, 1);

  const refunded = await service.refundInvoice("inv-1", "u1", "Test refund");
  assert.equal(refunded.invoice.status, "REFUNDED");

  const wh1 = await service.handleWebhook({
    eventId: "evt_1",
    eventType: "subscription.past_due",
    userId: "u1",
  });
  assert.equal(wh1.duplicate, false);
  assert.equal(wh1.status, "PAST_DUE");

  const wh2 = await service.handleWebhook({
    eventId: "evt_1",
    eventType: "subscription.past_due",
    userId: "u1",
  });
  assert.equal(wh2.duplicate, true);
});
