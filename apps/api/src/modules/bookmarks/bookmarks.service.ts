import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";

const VALID_REVISION_STATUSES = [
  "TO_SOLVE",
  "IN_PROGRESS",
  "NEEDS_REVISION",
  "COMPLETED",
] as const;

@Injectable()
export class BookmarksService {
  private readonly prisma = getPrismaClient();

  private async resolveProblem(problemIdOrSlug: string) {
    const clean = problemIdOrSlug.trim();
    const isUuid = /^[0-9a-f-]{36}$/i.test(clean);
    const problem = await this.prisma.problem.findFirst({
      where: isUuid ? { id: clean } : { slug: clean },
      select: {
        id: true,
        slug: true,
        publishedVersion: {
          select: {
            title: true,
            difficulty: true,
            topics: {
              select: { topic: { select: { slug: true, name: true } } },
            },
          },
        },
      },
    });
    if (!problem) throw new NotFoundException("Problem not found.");
    return problem;
  }

  async getDashboard(userId: string) {
    const [bookmarks, collections, submissions] = await Promise.all([
      this.prisma.problemBookmark.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        include: {
          collectionItems: {
            select: { collectionId: true },
          },
        },
      }),
      this.prisma.bookmarkCollection.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        include: {
          _count: { select: { items: true } },
        },
      }),
      this.prisma.problemSubmission.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          problemId: true,
          verdict: true,
          createdAt: true,
        },
      }),
    ]);

    const problemIds = bookmarks.map((b) => b.problemId);
    const problems =
      problemIds.length > 0
        ? await this.prisma.problem.findMany({
            where: { id: { in: problemIds } },
            select: {
              id: true,
              slug: true,
              publishedVersion: {
                select: {
                  title: true,
                  difficulty: true,
                  topics: {
                    select: { topic: { select: { slug: true, name: true } } },
                  },
                },
              },
            },
          })
        : [];

    const problemMap = new Map(problems.map((p) => [p.id, p]));
    const submissionStats = new Map<
      string,
      { solved: boolean; attempted: boolean; lastAttemptedAt: string }
    >();

    for (const sub of submissions) {
      const prev = submissionStats.get(sub.problemId);
      const isAcc = sub.verdict === "ACCEPTED";
      if (!prev) {
        submissionStats.set(sub.problemId, {
          solved: isAcc,
          attempted: true,
          lastAttemptedAt: sub.createdAt.toISOString(),
        });
      } else {
        if (isAcc) prev.solved = true;
      }
    }

    let solvedCount = 0;
    let attemptedCount = 0;
    let unsolvedCount = 0;

    const items = bookmarks
      .map((bm) => {
        const prob = problemMap.get(bm.problemId);
        if (!prob) return null;
        const st = submissionStats.get(bm.problemId);
        const actualStatus: "Solved" | "Attempted" | "Unsolved" = st?.solved
          ? "Solved"
          : st?.attempted
            ? "Attempted"
            : "Unsolved";

        if (actualStatus === "Solved") solvedCount += 1;
        else if (actualStatus === "Attempted") attemptedCount += 1;
        else unsolvedCount += 1;

        return {
          id: bm.id,
          problemId: bm.problemId,
          problemSlug: prob.slug,
          problemTitle: prob.publishedVersion?.title ?? prob.slug,
          difficulty: prob.publishedVersion?.difficulty ?? "CORE",
          topics:
            prob.publishedVersion?.topics.map((t) => t.topic) ?? [],
          platform: "SkillDrillCode",
          note: bm.note ?? "",
          revisionStatus: bm.revisionStatus,
          actualStatus,
          lastAttemptedAt: st?.lastAttemptedAt ?? null,
          collectionIds: bm.collectionItems.map((ci) => ci.collectionId),
          createdAt: bm.createdAt.toISOString(),
          updatedAt: bm.updatedAt.toISOString(),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      summary: {
        totalBookmarked: items.length,
        solvedCount,
        attemptedCount,
        unsolvedCount,
        collectionsCount: collections.length,
      },
      collections: collections.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description ?? "",
        isPublic: c.isPublic,
        itemsCount: c._count.items,
        updatedAt: c.updatedAt.toISOString(),
      })),
      bookmarks: items,
    };
  }

  async addBookmark(userId: string, problemIdOrSlug: string) {
    const problem = await this.resolveProblem(problemIdOrSlug);
    const bookmark = await this.prisma.problemBookmark.upsert({
      where: { userId_problemId: { userId, problemId: problem.id } },
      update: {},
      create: {
        userId,
        problemId: problem.id,
        revisionStatus: "TO_SOLVE",
      },
    });
    return { bookmarked: true, bookmark };
  }

  async removeBookmark(userId: string, problemIdOrSlug: string) {
    const problem = await this.resolveProblem(problemIdOrSlug);
    await this.prisma.problemBookmark.deleteMany({
      where: { userId, problemId: problem.id },
    });
    return { bookmarked: false };
  }

  async updateBookmark(
    userId: string,
    bookmarkId: string,
    body: { note?: string; revisionStatus?: string },
  ) {
    const existing = await this.prisma.problemBookmark.findFirst({
      where: { id: bookmarkId, userId },
    });
    if (!existing) throw new NotFoundException("Bookmark not found.");

    let nextRev = existing.revisionStatus;
    if (body.revisionStatus) {
      if (
        !(VALID_REVISION_STATUSES as readonly string[]).includes(
          body.revisionStatus,
        )
      ) {
        throw new BadRequestException("Invalid revision status.");
      }
      nextRev = body.revisionStatus;
    }

    const updated = await this.prisma.problemBookmark.update({
      where: { id: existing.id },
      data: {
        ...(body.note !== undefined ? { note: body.note.slice(0, 2000) } : {}),
        revisionStatus: nextRev,
      },
    });
    return updated;
  }

  async createCollection(
    userId: string,
    body: { name?: string; description?: string; isPublic?: boolean },
  ) {
    const name = (body.name ?? "").trim();
    if (name.length < 2) {
      throw new BadRequestException("Collection name must be at least 2 characters.");
    }
    return this.prisma.bookmarkCollection.create({
      data: {
        userId,
        name: name.slice(0, 100),
        description: body.description?.trim().slice(0, 300) || null,
        isPublic: Boolean(body.isPublic),
      },
    });
  }

  async updateCollection(
    userId: string,
    collectionId: string,
    body: { name?: string; description?: string; isPublic?: boolean },
  ) {
    const col = await this.prisma.bookmarkCollection.findFirst({
      where: { id: collectionId, userId },
    });
    if (!col) throw new NotFoundException("Collection not found.");

    return this.prisma.bookmarkCollection.update({
      where: { id: col.id },
      data: {
        ...(body.name !== undefined && body.name.trim().length >= 2
          ? { name: body.name.trim().slice(0, 100) }
          : {}),
        ...(body.description !== undefined
          ? { description: body.description.trim().slice(0, 300) || null }
          : {}),
        ...(typeof body.isPublic === "boolean"
          ? { isPublic: body.isPublic }
          : {}),
      },
    });
  }

  async deleteCollection(userId: string, collectionId: string) {
    const col = await this.prisma.bookmarkCollection.findFirst({
      where: { id: collectionId, userId },
    });
    if (!col) throw new NotFoundException("Collection not found.");
    await this.prisma.bookmarkCollection.delete({ where: { id: col.id } });
    return { deleted: true };
  }

  async addToCollection(
    userId: string,
    collectionId: string,
    bookmarkId: string,
  ) {
    const [col, bm] = await Promise.all([
      this.prisma.bookmarkCollection.findFirst({
        where: { id: collectionId, userId },
      }),
      this.prisma.problemBookmark.findFirst({
        where: { id: bookmarkId, userId },
      }),
    ]);
    if (!col || !bm) {
      throw new NotFoundException("Collection or bookmark not found.");
    }

    await this.prisma.bookmarkCollectionItem.upsert({
      where: {
        collectionId_bookmarkId: { collectionId, bookmarkId },
      },
      update: {},
      create: { collectionId, bookmarkId },
    });
    return { added: true };
  }

  async removeFromCollection(
    userId: string,
    collectionId: string,
    bookmarkId: string,
  ) {
    const col = await this.prisma.bookmarkCollection.findFirst({
      where: { id: collectionId, userId },
    });
    if (!col) throw new NotFoundException("Collection not found.");

    await this.prisma.bookmarkCollectionItem.deleteMany({
      where: { collectionId, bookmarkId },
    });
    return { removed: true };
  }
}
