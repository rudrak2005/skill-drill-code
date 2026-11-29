import { Injectable, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  DEFAULT_INTEGRITY_POLICIES,
  INTEGRITY_VERSION,
  analyzeAntiCheatSignals,
} from "./integrity.utils.js";

@Injectable()
export class IntegrityService {
  private readonly prisma = getPrismaClient();

  private async ensureDefaultPolicies() {
    const count = await this.prisma.integrityPolicy.count();
    if (count > 0) return;

    await this.prisma.integrityPolicy.createMany({
      data: DEFAULT_INTEGRITY_POLICIES,
      skipDuplicates: true,
    });
  }

  async listPolicies() {
    await this.ensureDefaultPolicies();
    const policies = await this.prisma.integrityPolicy.findMany({
      orderBy: { scope: "asc" },
    });
    return {
      version: INTEGRITY_VERSION,
      policies,
    };
  }

  async updatePolicy(
    scope: string,
    input: {
      allowCopy?: boolean;
      allowPaste?: boolean;
      blockExternalPaste?: boolean;
      visibleNotice?: string;
    },
  ) {
    await this.ensureDefaultPolicies();
    const cleanScope = scope.trim().toUpperCase();
    const existing = await this.prisma.integrityPolicy.findUnique({
      where: { scope: cleanScope },
    });
    if (!existing) {
      throw new NotFoundException(`Policy scope "${cleanScope}" not found.`);
    }

    const updated = await this.prisma.integrityPolicy.update({
      where: { scope: cleanScope },
      data: {
        ...(typeof input.allowCopy === "boolean" ? { allowCopy: input.allowCopy } : {}),
        ...(typeof input.allowPaste === "boolean" ? { allowPaste: input.allowPaste } : {}),
        ...(typeof input.blockExternalPaste === "boolean"
          ? { blockExternalPaste: input.blockExternalPaste }
          : {}),
        ...(typeof input.visibleNotice === "string"
          ? { visibleNotice: input.visibleNotice }
          : {}),
      },
    });
    return {
      version: INTEGRITY_VERSION,
      policy: updated,
    };
  }

  async logAuditEvent(
    userId: string,
    input: {
      scope?: string;
      eventType: string;
      severity?: string;
      details?: Record<string, unknown>;
    },
  ) {
    const event = await this.prisma.integrityAuditEvent.create({
      data: {
        userId,
        scope: input.scope?.trim().toUpperCase() || "ASSESSMENT",
        eventType: input.eventType.trim().toUpperCase(),
        severity: input.severity?.trim().toUpperCase() || "MEDIUM",
        detailsJson: (input.details ?? {}) as any,
      },
    });
    return {
      version: INTEGRITY_VERSION,
      event,
    };
  }

  async getReviewDashboard() {
    const [events, flags] = await Promise.all([
      this.prisma.integrityAuditEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      this.prisma.antiCheatFlag.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    return {
      version: INTEGRITY_VERSION,
      summary: {
        totalEvents: events.length,
        openFlags: flags.filter((f) => f.status === "OPEN").length,
        confirmedFlags: flags.filter((f) => f.status === "CONFIRMED").length,
      },
      events,
      flags,
    };
  }

  async analyzeSubmission(
    userId: string,
    input: {
      submissionRef?: string;
      code: string;
      compareCode?: string;
      solveSeconds?: number;
      tabSwitches?: number;
      pasteEvents?: number;
      sharedIpAccounts?: number;
    },
  ) {
    const detected = analyzeAntiCheatSignals({
      code: input.code ?? "",
      compareCode: input.compareCode,
      solveSeconds: Number(input.solveSeconds) || 0,
      tabSwitches: Number(input.tabSwitches) || 0,
      pasteEvents: Number(input.pasteEvents) || 0,
      sharedIpAccounts: Number(input.sharedIpAccounts) || 1,
    });

    const createdFlags = [];
    for (const sig of detected) {
      const flag = await this.prisma.antiCheatFlag.create({
        data: {
          userId,
          submissionRef: input.submissionRef?.trim() || `SUB-${Date.now()}`,
          signalType: sig.signalType,
          confidenceScore: sig.confidenceScore,
          status: "OPEN",
          evidenceJson: sig.evidence as any,
        },
      });
      createdFlags.push(flag);
    }

    return {
      version: INTEGRITY_VERSION,
      detectedCount: createdFlags.length,
      flags: createdFlags,
    };
  }

  async reviewFlag(
    flagId: string,
    input: { status: "REVIEWED" | "DISMISSED" | "CONFIRMED"; reviewerNotes?: string },
  ) {
    const existing = await this.prisma.antiCheatFlag.findUnique({
      where: { id: flagId },
    });
    if (!existing) throw new NotFoundException(`Flag "${flagId}" not found.`);

    const updated = await this.prisma.antiCheatFlag.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        ...(typeof input.reviewerNotes === "string"
          ? { reviewerNotes: input.reviewerNotes }
          : {}),
      },
    });
    return {
      version: INTEGRITY_VERSION,
      flag: updated,
    };
  }
}
