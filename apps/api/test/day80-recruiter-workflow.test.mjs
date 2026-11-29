import test from "node:test";
import assert from "node:assert/strict";
import {
  RECRUITER_WORKFLOW_VERSION,
  computeOrgAnalytics,
} from "../dist/modules/recruiter/recruiter.utils.js";
import { RecruiterService } from "../dist/modules/recruiter/recruiter.service.js";

test("Day 80: computeOrgAnalytics calculates shortlist rate, avgScore, and pipeline counts", () => {
  assert.equal(RECRUITER_WORKFLOW_VERSION, "day80-recruiter-workflow-v1");
  const stats = computeOrgAnalytics([
    { stage: "INVITED", score: null, shortlisted: false },
    { stage: "INTERVIEW_SCHEDULED", score: 90, shortlisted: true },
    { stage: "ASSESSMENT_COMPLETED", score: 70, shortlisted: false },
  ]);

  assert.equal(stats.totalInvited, 3);
  assert.equal(stats.completedCount, 2);
  assert.equal(stats.shortlistedCount, 1);
  assert.equal(stats.interviewCount, 1);
  assert.equal(stats.avgScore, 80);
  assert.equal(stats.shortlistRatePercent, 33);
});

test("Day 80: RecruiterService manages invites, stage transitions, shortlist, and audit trail", async () => {
  const service = new RecruiterService();
  const org = { id: "org-1", ownerId: "owner-1", name: "Acme" };
  const pipeline = [];
  const auditLogs = [];

  service.prisma = {
    recruiterOrg: { findFirst: async () => org },
    recruiterCandidatePipeline: {
      findMany: async () => pipeline,
      create: async ({ data }) => {
        const rec = { id: `cand-${pipeline.length + 1}`, ...data };
        pipeline.push(rec);
        return rec;
      },
      findUnique: async ({ where }) => {
        const rec = pipeline.find((p) => p.id === where.id);
        return rec ? { ...rec, org } : null;
      },
      update: async ({ where, data }) => {
        const idx = pipeline.findIndex((p) => p.id === where.id);
        pipeline[idx] = { ...pipeline[idx], ...data };
        return pipeline[idx];
      },
    },
    recruiterAuditLog: {
      findMany: async () => auditLogs,
      create: async ({ data }) => {
        const rec = { id: `log-${auditLogs.length + 1}`, ...data, createdAt: new Date() };
        auditLogs.push(rec);
        return rec;
      },
    },
  };

  const invited = await service.inviteCandidate("owner-1", "hr@acme.dev", {
    candidateEmail: "bob@example.com",
    candidateName: "Bob",
  });
  assert.match(invited.candidate.inviteToken, /^INV-/);

  const updated = await service.updatePipelineStage("cand-1", "owner-1", "hr@acme.dev", {
    stage: "INTERVIEW_SCHEDULED",
    score: 88,
  });
  assert.equal(updated.candidate.shortlisted, true);
  assert.equal(updated.candidate.score, 88);

  const dash = await service.getWorkflowDashboard("owner-1");
  assert.equal(dash.auditLogs.length, 2);
  assert.equal(dash.analytics.shortlistedCount, 1);
});
