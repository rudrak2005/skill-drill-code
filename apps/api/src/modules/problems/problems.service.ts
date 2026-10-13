import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";
import { CreateProblemDraftDto } from "./dto/create-problem-draft.dto.js";
import { assertValidProblemDraft } from "./problem-domain.js";


function prismaErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }

  return undefined;
}

@Injectable()
export class ProblemsService {
  async createDraft(authorId: string, dto: CreateProblemDraftDto) {
    assertValidProblemDraft(dto);

    const prisma = getPrismaClient();
    const topicIds = dto.topicIds ?? [];
    const tagIds = dto.tagIds ?? [];
    const visibility = dto.visibility ?? "PRIVATE";

    try {
      return await prisma.$transaction(async (tx) => {
        if (dto.organizationId) {
          const membershipCount = await tx.organizationMember.count({
            where: {
              organizationId: dto.organizationId,
              userId: authorId,
            },
          });

          if (membershipCount === 0) {
            throw new ForbiddenException(
              "You are not a member of the selected organization.",
            );
          }
        }

        if (topicIds.length > 0) {
          const topicCount = await tx.topic.count({
            where: { id: { in: topicIds } },
          });

          if (topicCount !== topicIds.length) {
            throw new BadRequestException(
              "One or more topic IDs do not exist.",
            );
          }
        }

        if (tagIds.length > 0) {
          const tagCount = await tx.tag.count({
            where: { id: { in: tagIds } },
          });

          if (tagCount !== tagIds.length) {
            throw new BadRequestException(
              "One or more tag IDs do not exist.",
            );
          }
        }

        const problem = await tx.problem.create({
          data: {
            slug: dto.slug,
            authorId,
            organizationId: dto.organizationId ?? null,
            visibility,
            status: "DRAFT",
            reviewStatus: "NOT_SUBMITTED",
          },
        });

        const initialVersion = await tx.problemVersion.create({
          data: {
            problemId: problem.id,
            versionNumber: 1,
            title: dto.title.trim(),
            statement: dto.statement.trim(),
            inputFormat: dto.inputFormat,
            outputFormat: dto.outputFormat,
            difficulty: dto.difficulty,
            timeLimitMs: dto.timeLimitMs,
            memoryLimitMb: dto.memoryLimitMb,

            constraints: {
              create: dto.constraints.map((item, index) => ({
                label: item.label.trim(),
                description: item.description.trim(),
                sortOrder: index,
              })),
            },

            examples: {
              create: dto.examples.map((item, index) => ({
                input: item.input,
                output: item.output,
                explanation: item.explanation,
                sortOrder: index,
              })),
            },

            testCases: {
              create: dto.testCases.map((item, index) => ({
                input: item.input,
                expectedOutput: item.expectedOutput,
                visibility: item.visibility,
                sortOrder: index,
              })),
            },

            referenceSolutions: {
              create: dto.referenceSolutions.map((item) => ({
                language: item.language,
                sourceCode: item.sourceCode,
                timeComplexity: item.timeComplexity,
                spaceComplexity: item.spaceComplexity,
              })),
            },

            hints: {
              create: (dto.hints ?? []).map((item, index) => ({
                content: item.content,
                sortOrder: index,
              })),
            },

            ...(dto.editorial
              ? {
                  editorial: {
                    create: {
                      content: dto.editorial.content,
                      timeComplexity: dto.editorial.timeComplexity,
                      spaceComplexity: dto.editorial.spaceComplexity,
                    },
                  },
                }
              : {}),

            topics: {
              create: topicIds.map((topicId) => ({
                topic: { connect: { id: topicId } },
              })),
            },

            tags: {
              create: tagIds.map((tagId) => ({
                tag: { connect: { id: tagId } },
              })),
            },
          },

          include: {
            constraints: true,
            examples: true,
            testCases: true,
            referenceSolutions: {
              select: {
                id: true,
                language: true,
                timeComplexity: true,
                spaceComplexity: true,
              },
            },
            hints: true,
            editorial: true,
            topics: {
              select: { topicId: true },
            },
            tags: {
              select: { tagId: true },
            },
          },
        });

        return {
          ...problem,
          initialVersion,
        };
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      const code = prismaErrorCode(error);

      if (code === "P2002") {
        throw new ConflictException(
          "A problem with this slug already exists.",
        );
      }

      if (code === "P2003" || code === "P2025") {
        throw new BadRequestException(
          "A referenced database record is invalid or no longer exists.",
        );
      }

      throw error;
    }
  }
  async createVersion(
  problemId: string,
  authorId: string,
  dto: CreateProblemDraftDto,
) {
  const prisma = getPrismaClient();

  return prisma.$transaction(async (tx) => {
    const problem = await tx.problem.findFirst({
      where: {
        id: problemId,
        authorId,
        status: { in: ["DRAFT", "PUBLISHED"] },
      },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
    });

    if (!problem) {
      throw new NotFoundException("Editable problem not found.");
    }

    if (problem.slug !== dto.slug) {
      throw new BadRequestException(
        "A new version cannot change the problem slug.",
      );
    }

    assertValidProblemDraft(dto);

    const latestVersion = problem.versions[0];
    const nextVersionNumber = (latestVersion?.versionNumber ?? 0) + 1;

    const version = await tx.problemVersion.create({
      data: {
        problemId,
        versionNumber: nextVersionNumber,
        title: dto.title.trim(),
        statement: dto.statement.trim(),
        inputFormat: dto.inputFormat,
        outputFormat: dto.outputFormat,
        difficulty: dto.difficulty,
        timeLimitMs: dto.timeLimitMs,
        memoryLimitMb: dto.memoryLimitMb,

        constraints: {
          create: dto.constraints.map((item, index) => ({
            label: item.label.trim(),
            description: item.description.trim(),
            sortOrder: index,
          })),
        },

        examples: {
          create: dto.examples.map((item, index) => ({
            input: item.input,
            output: item.output,
            explanation: item.explanation,
            sortOrder: index,
          })),
        },

        testCases: {
          create: dto.testCases.map((item, index) => ({
            input: item.input,
            expectedOutput: item.expectedOutput,
            visibility: item.visibility,
            sortOrder: index,
          })),
        },

        referenceSolutions: {
          create: dto.referenceSolutions.map((item) => ({
            language: item.language,
            sourceCode: item.sourceCode,
            timeComplexity: item.timeComplexity,
            spaceComplexity: item.spaceComplexity,
          })),
        },

        hints: {
          create: (dto.hints ?? []).map((item, index) => ({
            content: item.content,
            sortOrder: index,
          })),
        },

        ...(dto.editorial
          ? {
              editorial: {
                create: {
                  content: dto.editorial.content,
                  timeComplexity: dto.editorial.timeComplexity,
                  spaceComplexity: dto.editorial.spaceComplexity,
                },
              },
            }
          : {}),

        topics: {
          create: (dto.topicIds ?? []).map((topicId) => ({
            topic: { connect: { id: topicId } },
          })),
        },

        tags: {
          create: (dto.tagIds ?? []).map((tagId) => ({
            tag: { connect: { id: tagId } },
          })),
        },
      },
    });

    await tx.problem.update({
      where: { id: problemId },
      data: {
        status: "DRAFT",
        reviewStatus: "NOT_SUBMITTED",
        submittedAt: null,
        reviewedAt: null,
        reviewedById: null,
        reviewedVersionId: null,
        reviewNote: null,
      },
    });

    return {
      problemId,
      versionId: version.id,
      versionNumber: version.versionNumber,
      status: "DRAFT" as const,
    };
  });
}

  async getOwnDraft(authorId: string, problemId: string) {
    const prisma = getPrismaClient();

    const problem = await prisma.problem.findFirst({
      where: {
        id: problemId,
        authorId,
        status: "DRAFT",
      },

      include: {
        versions: {
          orderBy: { versionNumber: "desc" },

          include: {
            constraints: { orderBy: { sortOrder: "asc" } },
            examples: { orderBy: { sortOrder: "asc" } },
            testCases: { orderBy: { sortOrder: "asc" } },
            referenceSolutions: true,
            hints: { orderBy: { sortOrder: "asc" } },
            editorial: true,
            topics: { select: { topicId: true } },
            tags: { select: { tagId: true } },
          },
        },
      },
    });

    if (!problem) {
      // Avoid disclosing whether another user's draft exists.
      throw new NotFoundException("Problem draft not found.");
    }

    


    return problem;
  }
  async compareVersions(
  problemId: string,
  authorId: string,
  fromVersion: number,
  toVersion: number,
) {
  if (
    !Number.isInteger(fromVersion) ||
    !Number.isInteger(toVersion) ||
    fromVersion < 1 ||
    toVersion < 1 ||
    fromVersion === toVersion
  ) {
    throw new BadRequestException("Invalid version comparison.");
  }

  const prisma = getPrismaClient();

  const problem = await prisma.problem.findFirst({
    where: { id: problemId, authorId },
    select: {
      id: true,
      versions: {
        where: {
          versionNumber: { in: [fromVersion, toVersion] },
        },
        include: {
          constraints: { orderBy: { sortOrder: "asc" } },
          examples: { orderBy: { sortOrder: "asc" } },
          topics: { select: { topicId: true } },
          tags: { select: { tagId: true } },
        },
      },
    },
  });

  if (!problem) {
    throw new NotFoundException("Problem not found.");
  }

  const from = problem.versions.find(
    (version) => version.versionNumber === fromVersion,
  );

  const to = problem.versions.find(
    (version) => version.versionNumber === toVersion,
  );

  if (!from || !to) {
    throw new NotFoundException("One or both versions were not found.");
  }

  return { problemId, from, to };
}
}