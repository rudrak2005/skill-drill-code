import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  SAAS_BILLING_VERSION,
  SAAS_PLAN_CATALOG,
  generateInvoiceNumber,
  getPlanSpec,
} from "./billing.utils.js";

@Injectable()
export class BillingService {
  private readonly prisma = getPrismaClient();

  async getOrCreateSubscription(userId: string) {
    let sub = await this.prisma.saasSubscription.findUnique({
      where: { userId },
    });
    if (!sub) {
      const free = getPlanSpec("FREE");
      sub = await this.prisma.saasSubscription.create({
        data: {
          userId,
          planKey: free.planKey,
          status: "ACTIVE",
          entitlementsJson: free.entitlements as any,
          usageLimitsJson: free.usageLimits as any,
          usageCountersJson: { aiInterviewsUsed: 1, workspacesUsed: 1 } as any,
          featureFlagsJson: free.defaultFeatureFlags as any,
          currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
        },
      });
    }
    return sub;
  }

  async getBillingState(userId: string) {
    const subscription = await this.getOrCreateSubscription(userId);
    const [invoices, auditLogs] = await Promise.all([
      this.prisma.billingInvoice.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      this.prisma.billingAuditLog.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return {
      version: SAAS_BILLING_VERSION,
      plans: SAAS_PLAN_CATALOG,
      subscription,
      invoices,
      auditLogs,
    };
  }

  // Day 81 + Day 82: Idempotent Plan Checkout & Payment Boundary
  async subscribeToPlan(
    userId: string,
    input: { planKey: string; idempotencyKey?: string; orgId?: string },
  ) {
    const plan = getPlanSpec(input.planKey);
    const idempotencyKey =
      input.idempotencyKey?.trim() || `sub-${userId}-${plan.planKey}-${Date.now()}`;

    const existingInvoice = await this.prisma.billingInvoice.findUnique({
      where: { idempotencyKey },
    });
    if (existingInvoice) {
      const subscription = await this.getOrCreateSubscription(userId);
      return {
        version: SAAS_BILLING_VERSION,
        idempotentReplay: true,
        subscription,
        invoice: existingInvoice,
      };
    }

    const sub = await this.getOrCreateSubscription(userId);
    const updatedSub = await this.prisma.saasSubscription.update({
      where: { id: sub.id },
      data: {
        planKey: plan.planKey,
        status: "ACTIVE",
        ...(input.orgId ? { orgId: input.orgId } : {}),
        entitlementsJson: plan.entitlements as any,
        usageLimitsJson: plan.usageLimits as any,
        featureFlagsJson: plan.defaultFeatureFlags as any,
        currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
      },
    });

    const invoice = await this.prisma.billingInvoice.create({
      data: {
        subscriptionId: updatedSub.id,
        userId,
        invoiceNumber: generateInvoiceNumber(),
        amountCents: plan.priceCents,
        currency: "USD",
        status: "PAID",
        idempotencyKey,
      },
    });

    await this.prisma.billingAuditLog.create({
      data: {
        userId,
        action: `SUBSCRIBED_${plan.planKey}`,
        detailsJson: {
          invoiceNumber: invoice.invoiceNumber,
          amountCents: invoice.amountCents,
          idempotencyKey,
        } as any,
      },
    });

    return {
      version: SAAS_BILLING_VERSION,
      idempotentReplay: false,
      subscription: updatedSub,
      invoice,
    };
  }

  async updateFeatureFlags(userId: string, flags: Record<string, boolean>) {
    const sub = await this.getOrCreateSubscription(userId);
    const nextFlags = {
      ...((sub.featureFlagsJson as Record<string, boolean>) ?? {}),
      ...flags,
    };
    const updated = await this.prisma.saasSubscription.update({
      where: { id: sub.id },
      data: { featureFlagsJson: nextFlags as any },
    });
    await this.prisma.billingAuditLog.create({
      data: {
        userId,
        action: "UPDATED_FEATURE_FLAGS",
        detailsJson: nextFlags as any,
      },
    });
    return {
      version: SAAS_BILLING_VERSION,
      subscription: updated,
    };
  }

  async refundInvoice(invoiceId: string, userId: string, reason?: string) {
    const invoice = await this.prisma.billingInvoice.findFirst({
      where: { id: invoiceId, userId },
    });
    if (!invoice) {
      throw new NotFoundException(`Invoice "${invoiceId}" not found.`);
    }
    if (invoice.status === "REFUNDED") {
      throw new BadRequestException("Invoice is already refunded.");
    }

    const updated = await this.prisma.billingInvoice.update({
      where: { id: invoice.id },
      data: {
        status: "REFUNDED",
        refundedAmountCents: invoice.amountCents,
      },
    });

    await this.prisma.billingAuditLog.create({
      data: {
        userId,
        action: "INVOICE_REFUNDED",
        detailsJson: {
          invoiceNumber: invoice.invoiceNumber,
          refundedAmountCents: invoice.amountCents,
          reason: reason?.trim() || "Customer request",
        } as any,
      },
    });

    return {
      version: SAAS_BILLING_VERSION,
      invoice: updated,
    };
  }

  // Day 82: Idempotent Webhook Handler
  async handleWebhook(input: {
    eventId: string;
    eventType: string;
    userId: string;
    planKey?: string;
  }) {
    const eventId = input.eventId?.trim();
    if (!eventId) throw new BadRequestException("eventId is required.");

    const existing = await this.prisma.billingWebhookEvent.findUnique({
      where: { eventId },
    });
    if (existing) {
      return {
        version: SAAS_BILLING_VERSION,
        duplicate: true,
        event: existing,
      };
    }

    const recorded = await this.prisma.billingWebhookEvent.create({
      data: {
        eventId,
        eventType: input.eventType,
        payloadJson: input as any,
      },
    });

    const sub = await this.getOrCreateSubscription(input.userId);
    let nextStatus = sub.status;
    if (input.eventType === "subscription.past_due") nextStatus = "PAST_DUE";
    else if (input.eventType === "subscription.canceled") nextStatus = "CANCELED";
    else if (input.eventType === "invoice.paid") nextStatus = "ACTIVE";

    await this.prisma.saasSubscription.update({
      where: { id: sub.id },
      data: { status: nextStatus },
    });

    await this.prisma.billingAuditLog.create({
      data: {
        userId: input.userId,
        action: `WEBHOOK_${input.eventType.toUpperCase()}`,
        detailsJson: { eventId, nextStatus } as any,
      },
    });

    return {
      version: SAAS_BILLING_VERSION,
      duplicate: false,
      status: nextStatus,
      event: recorded,
    };
  }
}
