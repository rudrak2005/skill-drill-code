import test from "node:test";
import assert from "node:assert/strict";
import {
  RECRUITER_VERSION,
  generateAssessmentInviteCode,
  permissionsForRole,
} from "../dist/modules/recruiter/recruiter.utils.js";
import { RecruiterService } from "../dist/modules/recruiter/recruiter.service.js";

test("Day 79: permissionsForRole and generateAssessmentInviteCode enforce role permissions", () => {
  assert.equal(RECRUITER_VERSION, "day79-recruiter-v1");
  assert.ok(permissionsForRole("ADMIN").includes("MANAGE_MEMBERS"));
  assert.ok(!permissionsForRole("REVIEWER").includes("CREATE_ASSESSMENT"));
  assert.match(generateAssessmentInviteCode(), /^REC-[A-F0-9]{6}$/);
});

test("Day 79: RecruiterService creates org, adds members, searches candidates, and creates assessment", async () => {
  const service = new RecruiterService();
  let orgRec = null;
  const members = [];
  const assessments = [];

  service.prisma = {
    recruiterOrg: {
      findFirst: async () =>
        orgRec ? { ...orgRec, members, assessments } : null,
      create: async ({ data }) => {
        orgRec = { id: "org-1", ...data };
        return orgRec;
      },
      update: async ({ data }) => {
        orgRec = { ...orgRec, ...data };
        return orgRec;
      },
    },
    recruiterMember: {
      create: async ({ data }) => {
        const rec = { id: `m-${members.length + 1}`, ...data };
        members.push(rec);
        return rec;
      },
      upsert: async ({ create }) => {
        const rec = { id: `m-${members.length + 1}`, ...create };
        members.push(rec);
        return rec;
      },
    },
    skillPassport: {
      findMany: async () => [
        {
          userId: "cand-1",
          overallScore: 88,
          verificationCode: "AA-PASS-999",
          shareSlug: "alice",
          isPublic: true,
          breakdownJson: {},
          user: { id: "cand-1", email: "alice@example.com" },
        },
      ],
    },
    recruiterAssessment: {
      create: async ({ data }) => {
        const rec = { id: `ra-${assessments.length + 1}`, ...data };
        assessments.push(rec);
        return rec;
      },
    },
  };

  const ws = await service.createOrUpdateOrg("owner-1", "hr@acme.dev", {
    name: "Acme Corp",
  });
  assert.equal(ws.org.name, "Acme Corp");
  assert.equal(ws.org.members.length, 1);

  const mem = await service.addOrgMember("owner-1", {
    email: "lead@acme.dev",
    role: "RECRUITER",
  });
  assert.equal(mem.member.role, "RECRUITER");

  const cands = await service.searchCandidates({ minScore: 70 });
  assert.equal(cands.candidates.length, 1);

  const assess = await service.createRecruiterAssessment("owner-1", {
    title: "Backend Screen",
    skills: ["DSA", "System Design"],
  });
  assert.match(assess.assessment.inviteCode, /^REC-/);
});
