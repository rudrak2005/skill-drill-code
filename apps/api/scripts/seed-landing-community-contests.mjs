import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { getPrismaClient } from "@algoarenaai/database";

dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });

const prisma = getPrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    take: 6,
    select: { id: true, displayName: true, email: true },
  });

  if (users.length === 0) {
    console.log("No users found; skipping.");
    return;
  }

  // 1. Seed UserGamification ratings if empty
  const existingGam = await prisma.userGamification.count();
  if (existingGam === 0) {
    const baseRatings = [1845, 1720, 1650, 1540, 1430, 1320];
    const baseXp = [2450, 1980, 1620, 1290, 940, 680];
    for (let i = 0; i < users.length; i++) {
      await prisma.userGamification.upsert({
        where: { userId: users[i].id },
        update: {},
        create: {
          userId: users[i].id,
          rating: baseRatings[i] ?? 1250,
          totalXp: baseXp[i] ?? 400,
        },
      });
    }
    console.log(`Seeded ${users.length} UserGamification leaderboard rows.`);
  }

  // 2. Seed Contests if empty
  const existingContests = await prisma.contest.count();
  if (existingContests === 0) {
    const sampleProblems = await prisma.problem.findMany({
      where: { status: "PUBLISHED", visibility: "PUBLIC", publishedVersionId: { not: null } },
      take: 6,
      select: { id: true, publishedVersionId: true },
    });

    const now = Date.now();
    const contestDefs = [
      {
        slug: "algoarena-weekly-sprint-1",
        title: "AlgoArena Weekly Sprint #1",
        description: "90-minute rated contest featuring Rookie to Elite algorithmic challenges.",
        startsAt: new Date(now - 30 * 60 * 1000), // LIVE now
        endsAt: new Date(now + 2 * 60 * 60 * 1000),
        status: "PUBLISHED",
      },
      {
        slug: "algoarena-biweekly-arena-12",
        title: "Biweekly Arena #12 — Trees & Graphs",
        description: "Test your graph traversal, DP, and tree optimization speed.",
        startsAt: new Date(now + 2 * 24 * 60 * 60 * 1000),
        endsAt: new Date(now + 2 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000),
        status: "PUBLISHED",
      },
    ];

    for (const def of contestDefs) {
      const contest = await prisma.contest.create({
        data: {
          id: randomUUID(),
          slug: def.slug,
          title: def.title,
          description: def.description,
          startsAt: def.startsAt,
          endsAt: def.endsAt,
          status: def.status,
        },
      });

      for (let i = 0; i < Math.min(3, sampleProblems.length); i++) {
        const prob = sampleProblems[i];
        if (!prob.publishedVersionId) continue;
        await prisma.contestProblem.create({
          data: {
            id: randomUUID(),
            contestId: contest.id,
            problemId: prob.id,
            problemVersionId: prob.publishedVersionId,
            points: (i + 1) * 100,
            sortOrder: i,
          },
        });
      }

      // Register first 3 users so participant count is realistic
      for (let i = 0; i < Math.min(3, users.length); i++) {
        await prisma.contestRegistration.create({
          data: {
            id: randomUUID(),
            contestId: contest.id,
            userId: users[i].id,
          },
        });
      }
    }
    console.log("Seeded 2 real contests with problems and registrations.");
  }

  // 3. Seed CommunityPost feedback if empty
  const existingPosts = await prisma.communityPost.count();
  if (existingPosts === 0) {
    const posts = [
      {
        authorId: users[0].id,
        title: "Think-Before-Code + Visual Diagrams made Tree & Graph problems click!",
        content: "Solving C-07 Mirror the Warehouse Tree and A-16 Dijkstra Flight Network with the built-in visual diagrams and C++ reference checks saved me hours of debugging.",
        topicCategory: "Platform Feedback",
        likesCount: 24,
        commentsCount: 5,
      },
      {
        authorId: users[Math.min(1, users.length - 1)].id,
        title: "Rolling Hash + Binary Search tip for Q-08 Duplicate Platoon Message",
        content: "Using 64-bit unsigned rolling hash with binary search on length passes in O((N+M) log min(N,M)) cleanly without TLE on 100k inputs.",
        topicCategory: "Strings & Matching",
        likesCount: 18,
        commentsCount: 3,
      },
      {
        authorId: users[Math.min(2, users.length - 1)].id,
        title: "SQL Workspace & System Design Canvas in one place is super helpful",
        content: "Practicing SQL queries right after DSA sliding window drills helped me prep for full-stack backend interviews seamlessly.",
        topicCategory: "Interview Prep",
        likesCount: 15,
        commentsCount: 4,
      },
    ];

    for (const p of posts) {
      await prisma.communityPost.create({
        data: {
          id: randomUUID(),
          authorId: p.authorId,
          postType: "TEXT",
          title: p.title,
          content: p.content,
          topicCategory: p.topicCategory,
          likesCount: p.likesCount,
          commentsCount: p.commentsCount,
          status: "ACTIVE",
        },
      });
    }
    console.log("Seeded 3 real CommunityPost feedback entries.");
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
