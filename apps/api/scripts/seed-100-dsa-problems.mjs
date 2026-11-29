import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getPrismaClient } from "@algoarenaai/database";
import { REF_SOLUTIONS_PART1 } from "./data/ref-solutions-part1.mjs";
import { REF_SOLUTIONS_PART2 } from "./data/ref-solutions-part2.mjs";

const REF_SOLUTIONS = { ...REF_SOLUTIONS_PART1, ...REF_SOLUTIONS_PART2 };

dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });

const dataPath = resolve(process.cwd(), "scripts/data/problems-100.json");
const problems = JSON.parse(readFileSync(dataPath, "utf-8"));

const prisma = getPrismaClient();

async function main() {
  const author = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true },
  });

  if (!author) {
    throw new Error("No user found in database to assign as problem author.");
  }

  console.log(`Seeding ${problems.length} DSA problems as author ${author.email} (${author.id})...`);

  // 1. Upsert all unique topics first
  const topicMap = new Map();
  const uniqueTopics = new Map();
  for (const p of problems) {
    if (!uniqueTopics.has(p.topicSlug)) {
      uniqueTopics.set(p.topicSlug, p.topic);
    }
  }

  for (const [slug, name] of uniqueTopics.entries()) {
    const topic = await prisma.topic.upsert({
      where: { slug },
      update: { name },
      create: {
        slug,
        name,
        description: `DSA topic group: ${name}`,
      },
      select: { id: true, slug: true },
    });
    topicMap.set(slug, topic.id);
  }
  console.log(`Upserted ${topicMap.size} topics.`);

  let createdCount = 0;
  let skippedCount = 0;
  const now = new Date();

  for (const item of problems) {
    const existing = await prisma.problem.findUnique({
      where: { slug: item.slug },
      select: { id: true, publishedVersionId: true },
    });

    if (existing?.publishedVersionId) {
      await prisma.problemVersion.update({
        where: { id: existing.publishedVersionId },
        data: {
          title: item.title,
          statement: item.statement,
          inputFormat: item.inputFormat,
          outputFormat: item.outputFormat,
        },
      });
      const refCode = REF_SOLUTIONS[item.code];
      if (refCode) {
        await prisma.problemReferenceSolution.upsert({
          where: {
            problemVersionId_language: {
              problemVersionId: existing.publishedVersionId,
              language: "CPP",
            },
          },
          update: {
            sourceCode: refCode,
            timeComplexity: item.editorial?.timeComplexity ?? null,
            spaceComplexity: item.editorial?.spaceComplexity ?? null,
          },
          create: {
            id: randomUUID(),
            problemVersionId: existing.publishedVersionId,
            language: "CPP",
            sourceCode: refCode,
            timeComplexity: item.editorial?.timeComplexity ?? null,
            spaceComplexity: item.editorial?.spaceComplexity ?? null,
          },
        });
      }
      skippedCount += 1;
      if (skippedCount % 20 === 0) {
        console.log(`Updated existing: ${skippedCount} (${item.code} ${item.title})`);
      }
      continue;
    }

    const topicId = topicMap.get(item.topicSlug);
    const testCases =
      item.sampleTests.length > 0
        ? item.sampleTests.map((tc, idx) => ({
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            visibility: "SAMPLE",
            sortOrder: idx,
          }))
        : [
            {
              input: item.example.input,
              expectedOutput: item.example.output,
              visibility: "SAMPLE",
              sortOrder: 0,
            },
          ];

    const problem = existing
      ? await prisma.problem.update({
          where: { id: existing.id },
          data: {
            visibility: "PUBLIC",
            status: "PUBLISHED",
            reviewStatus: "APPROVED",
            publishedAt: now,
          },
        })
      : await prisma.problem.create({
          data: {
            id: randomUUID(),
            slug: item.slug,
            authorId: author.id,
            visibility: "PUBLIC",
            status: "PUBLISHED",
            reviewStatus: "APPROVED",
            publishedAt: now,
          },
        });

    const existingVersion = await prisma.problemVersion.findUnique({
      where: {
        problemId_versionNumber: {
          problemId: problem.id,
          versionNumber: 1,
        },
      },
      select: { id: true },
    });

    let versionId = existingVersion?.id;
    if (!versionId) {
      versionId = randomUUID();
      await prisma.problemVersion.create({
        data: {
          id: versionId,
          problemId: problem.id,
          versionNumber: 1,
          title: item.title,
          statement: item.statement,
          inputFormat: item.inputFormat,
          outputFormat: item.outputFormat,
          difficulty: item.difficulty,
          timeLimitMs: 2000,
          memoryLimitMb: 256,
        },
      });

      if (item.constraints.length > 0) {
        await prisma.problemConstraint.createMany({
          data: item.constraints.map((c, idx) => ({
            id: randomUUID(),
            problemVersionId: versionId,
            label: c.label,
            description: c.description,
            sortOrder: idx,
          })),
        });
      }

      await prisma.problemExample.create({
        data: {
          id: randomUUID(),
          problemVersionId: versionId,
          input: item.example.input,
          output: item.example.output,
          explanation: item.example.explanation,
          sortOrder: 0,
        },
      });

      await prisma.problemTestCase.createMany({
        data: testCases.map((tc) => ({
          id: randomUUID(),
          problemVersionId: versionId,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          visibility: tc.visibility,
          sortOrder: tc.sortOrder,
        })),
      });

      const hints = item.hints.filter(Boolean);
      if (hints.length > 0) {
        await prisma.problemHint.createMany({
          data: hints.map((content, idx) => ({
            id: randomUUID(),
            problemVersionId: versionId,
            content,
            sortOrder: idx,
          })),
        });
      }

      await prisma.problemEditorial.create({
        data: {
          id: randomUUID(),
          problemVersionId: versionId,
          content: item.editorial.content,
          timeComplexity: item.editorial.timeComplexity,
          spaceComplexity: item.editorial.spaceComplexity,
        },
      });

      if (topicId) {
        await prisma.problemVersionTopic.create({
          data: {
            problemVersionId: versionId,
            topicId,
          },
        });
      }
    }

    await prisma.problem.update({
      where: { id: problem.id },
      data: { publishedVersionId: versionId },
    });

    createdCount += 1;
    if (createdCount % 10 === 0) {
      console.log(`Progress: ${createdCount} seeded (${item.code} ${item.title})`);
    }
  }

  const totalPublished = await prisma.problem.count({
    where: {
      status: "PUBLISHED",
      visibility: "PUBLIC",
      publishedVersionId: { not: null },
    },
  });

  const byDifficulty = await prisma.problemVersion.groupBy({
    by: ["difficulty"],
    where: {
      publishedFor: {
        status: "PUBLISHED",
        visibility: "PUBLIC",
      },
    },
    _count: { _all: true },
  });

  console.log(`Seed complete: created=${createdCount}, already_published=${skippedCount}`);
  console.log(`Total PUBLIC PUBLISHED problems in DB: ${totalPublished}`);
  console.log("Breakdown by difficulty:", byDifficulty);
}

main()
  .catch((err) => {
    console.error("Failed to seed problems:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
