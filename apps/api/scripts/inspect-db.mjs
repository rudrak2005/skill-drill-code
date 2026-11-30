import dotenv from "dotenv";
import { resolve } from "node:path";
import { getPrismaClient } from "@algoarenaai/database";

dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });

const prisma = getPrismaClient();

async function main() {
  const all = await prisma.problem.findMany({
    where: { status: "PUBLISHED", publishedVersionId: { not: null } },
    orderBy: { slug: "asc" },
    select: {
      slug: true,
      publishedVersion: {
        select: {
          title: true,
          difficulty: true,
          statement: true,
          topics: { select: { topic: { select: { slug: true, name: true } } } },
          _count: { select: { testCases: true, referenceSolutions: true } },
        },
      },
    },
  });

  const noDiagram = all
    .filter((p) => !p.publishedVersion?.statement?.includes("```diagram"))
    .map((p) => ({
      slug: p.slug,
      title: p.publishedVersion?.title,
      diff: p.publishedVersion?.difficulty,
      topics: p.publishedVersion?.topics.map((t) => t.topic.name),
      len: p.publishedVersion?.statement?.length,
      tests: p.publishedVersion?._count.testCases,
    }));

  console.log("NO DIAGRAM COUNT:", noDiagram.length);
  console.log(JSON.stringify(noDiagram, null, 2));
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
