
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";
import { ReviewProblemDto } from "./dto/problem-admin.dto.js";

@Injectable()
export class ProblemPublishingService {
  async submitForReview(problemId: string, authorId: string) {
    const prisma = getPrismaClient();

    return prisma.$transaction(async (tx) => {
      const problem = await tx.problem.findFirst({
        where: {
          id: problemId,
          authorId,
        },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
          },
        },
      });

      if (!problem) {
        throw new NotFoundException("Problem not found.");
      }

      if (problem.status !== "DRAFT") {
        throw new ConflictException("Only drafts can be submitted.");
      }

      if (problem.versions.length === 0) {
        throw new BadRequestException("A problem version is required.");
      }

      return tx.problem.update({
        where: { id: problemId },
        data: {
          status: "IN_REVIEW",
          reviewStatus: "PENDING",
          submittedAt: new Date(),
          reviewedAt: null,
          reviewedById: null,
          reviewedVersionId: null,
          reviewNote: null,
        },
      });
    });
  }

  async review(
    problemId: string,
    reviewerId: string,
    dto: ReviewProblemDto,
  ) {
    const prisma = getPrismaClient();

    return prisma.$transaction(async (tx) => {
      const problem = await tx.problem.findUnique({
        where: { id: problemId },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
          },
        },
      });

      if (!problem) {
        throw new NotFoundException("Problem not found.");
      }

      if (problem.authorId === reviewerId) {
        throw new ForbiddenException(
          "Authors cannot review their own problems.",
        );
      }

      if (
        problem.status !== "IN_REVIEW" ||
        problem.reviewStatus !== "PENDING"
      ) {
        throw new ConflictException(
          "Only pending submitted problems can be reviewed.",
        );
      }

      const latestVersion = problem.versions[0];

      if (!latestVersion) {
        throw new BadRequestException("Problem version is missing.");
      }

      const reviewNote = dto.note?.trim() || null;
      const reviewedAt = new Date();

      const updated = await tx.problem.updateMany({
        where: {
          id: problemId,
          status: "IN_REVIEW",
          reviewStatus: "PENDING",
          updatedAt: problem.updatedAt,
        },
        data: {
          reviewStatus: dto.decision,
          reviewedAt,
          reviewedById: reviewerId,
          reviewedVersionId: latestVersion.id,
          reviewNote,
          status:
            dto.decision === "APPROVED" ? "IN_REVIEW" : "DRAFT",
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          "Problem review state changed. Reload and retry.",
        );
      }

      await tx.problemReviewEvent.create({
        data: {
          problemId,
          reviewerId,
          decision: dto.decision,
          note: reviewNote,
        },
      });

      return {
        problemId,
        reviewedVersionId: latestVersion.id,
        reviewedVersionNumber: latestVersion.versionNumber,
        decision: dto.decision,
      };
    });
  }

  async publish(problemId: string, publisherId: string) {
    const prisma = getPrismaClient();

    return prisma.$transaction(async (tx) => {
      const problem = await tx.problem.findUnique({
        where: { id: problemId },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
          },
        },
      });

      if (!problem) {
        throw new NotFoundException("Problem not found.");
      }

      if (problem.authorId === publisherId) {
        throw new ForbiddenException(
          "The author cannot publish their own problem.",
        );
      }

      if (
        problem.status !== "IN_REVIEW" ||
        problem.reviewStatus !== "APPROVED"
      ) {
        throw new ConflictException(
          "Only approved problems can be published.",
        );
      }

      const latestVersion = problem.versions[0];

      if (!latestVersion) {
        throw new BadRequestException("Problem version is missing.");
      }

      if (
        !problem.reviewedAt ||
        !problem.reviewedById ||
        !problem.reviewedVersionId
      ) {
        throw new ConflictException(
          "A valid independent review is required.",
        );
      }

      if (problem.reviewedVersionId !== latestVersion.id) {
        throw new ConflictException(
          "The latest version is not the reviewed version. Submit it for review again.",
        );
      }

      if (problem.reviewedById === problem.authorId) {
        throw new ForbiddenException(
          "The author cannot approve their own problem.",
        );
      }

      const publishedAt = new Date();

      const result = await tx.problem.updateMany({
        where: {
          id: problemId,
          status: "IN_REVIEW",
          reviewStatus: "APPROVED",
          reviewedAt: problem.reviewedAt,
          reviewedById: problem.reviewedById,
          reviewedVersionId: latestVersion.id,
        },
        data: {
          status: "PUBLISHED",
          visibility: "PUBLIC",
          publishedAt,
          publishedVersionId: latestVersion.id,
        },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          "Problem state changed. Reload and retry.",
        );
      }

      return tx.problem.findUniqueOrThrow({
        where: { id: problemId },
        include: {
          publishedVersion: true,
        },
      });
    });
  }

  async archive(problemId: string, _actorId: string) {
    const prisma = getPrismaClient();

    const result = await prisma.problem.updateMany({
      where: {
        id: problemId,
        status: {
          in: ["DRAFT", "IN_REVIEW", "PUBLISHED"],
        },
      },
      data: {
        status: "ARCHIVED",
        archivedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new NotFoundException(
        "Problem not found or already archived.",
      );
    }

    return {
      id: problemId,
      status: "ARCHIVED" as const,
    };
  }
}
