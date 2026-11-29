import test from "node:test";
import assert from "node:assert/strict";
import {
  CAREER_VERSION,
  SEED_JOB_POSTINGS,
  filterJobPostings,
  isJobExpired,
} from "../dist/modules/career/career.utils.js";
import { CareerService } from "../dist/modules/career/career.service.js";

test("Day 76: filterJobPostings filters by roleType, workMode, location, and skill", () => {
  assert.equal(CAREER_VERSION, "day76-77-career-v1");
  const sample = SEED_JOB_POSTINGS.map((j, idx) => ({
    id: `job-${idx}`,
    ...j,
    skillsJson: j.skills,
    expiresAt: new Date(Date.now() + j.daysUntilExpiry * 86_400_000),
  }));

  const internships = filterJobPostings(sample, { roleType: "INTERNSHIP" });
  assert.equal(internships.length, 2);

  const redisRoles = filterJobPostings(sample, { skill: "Redis" });
  assert.equal(redisRoles[0].company, "Stripe");

  assert.equal(isJobExpired(new Date(Date.now() - 10_000)), true);
});

test("Day 77: CareerService tracks saved/applied jobs and refreshes expired postings", async () => {
  const service = new CareerService();
  const jobs = SEED_JOB_POSTINGS.map((j, idx) => ({
    id: `job-${idx + 1}`,
    ...j,
    skillsJson: j.skills,
    expiresAt: new Date(Date.now() + j.daysUntilExpiry * 86_400_000),
    isActive: true,
  }));
  const apps = [];

  service.prisma = {
    jobPosting: {
      count: async () => jobs.length,
      findMany: async () => jobs,
      findUnique: async ({ where }) => jobs.find((j) => j.id === where.id) ?? null,
      updateMany: async () => ({ count: 1 }),
    },
    jobApplication: {
      findMany: async () =>
        apps.map((a) => ({ ...a, job: jobs.find((j) => j.id === a.jobId) })),
      findUnique: async ({ where }) =>
        apps.find(
          (a) =>
            a.userId === where.userId_jobId.userId &&
            a.jobId === where.userId_jobId.jobId,
        ) ?? null,
      upsert: async ({ create, update, where }) => {
        const idx = apps.findIndex(
          (a) =>
            a.userId === where.userId_jobId.userId &&
            a.jobId === where.userId_jobId.jobId,
        );
        if (idx >= 0) {
          apps[idx] = { ...apps[idx], ...update };
          return { ...apps[idx], job: jobs.find((j) => j.id === apps[idx].jobId) };
        }
        const rec = { id: `app-${apps.length + 1}`, ...create };
        apps.push(rec);
        return { ...rec, job: jobs.find((j) => j.id === rec.jobId) };
      },
    },
  };

  const listed = await service.listJobs("u1", { workMode: "REMOTE" });
  assert.ok(listed.jobs.length >= 2);

  const applied = await service.upsertApplication("u1", {
    jobId: "job-1",
    status: "APPLIED",
  });
  assert.equal(applied.application.status, "APPLIED");
  assert.ok(applied.application.appliedAt);

  const refreshed = await service.refreshExpiredJobs();
  assert.equal(refreshed.refreshedCount, 1);
});
