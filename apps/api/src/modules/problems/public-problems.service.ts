
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { getPrismaClient } from "@algoarenaai/database";

const DIFFICULTIES = [
  "ROOKIE",
  "CORE",
  "ELITE",
  "APEX",
  "QUANTUM",
  "MINDBEND",
] as const;

type Difficulty = (typeof DIFFICULTIES)[number];

export interface PublicProblemQuery {
  page?: string;
  limit?: string;
  search?: string;
  difficulty?: string;
  tag?: string;
}

@Injectable()
export class PublicProblemsService {
  private readonly listCache = new Map<
    string,
    { ts: number; value: Awaited<ReturnType<PublicProblemsService["fetchListFromDb"]>> }
  >();
  private readonly listInFlight = new Map<
    string,
    Promise<Awaited<ReturnType<PublicProblemsService["fetchListFromDb"]>>>
  >();
  private catalogCache: {
    ts: number;
    value: Awaited<ReturnType<PublicProblemsService["fetchCatalogFromDb"]>>;
  } | null = null;
  private catalogInFlight: Promise<
    Awaited<ReturnType<PublicProblemsService["fetchCatalogFromDb"]>>
  > | null = null;
  private readonly slugCache = new Map<
    string,
    {
      ts: number;
      value: Awaited<ReturnType<PublicProblemsService["fetchBySlugFromDb"]>>;
    }
  >();
  private readonly slugInFlight = new Map<
    string,
    Promise<Awaited<ReturnType<PublicProblemsService["fetchBySlugFromDb"]>>>
  >();

  async listCatalog() {
    if (this.catalogCache && Date.now() - this.catalogCache.ts < 300_000) {
      return this.catalogCache.value;
    }
    if (this.catalogInFlight) {
      return this.catalogInFlight;
    }

    this.catalogInFlight = this.fetchCatalogFromDb()
      .then((value) => {
        this.catalogCache = { ts: Date.now(), value };
        return value;
      })
      .finally(() => {
        this.catalogInFlight = null;
      });

    return this.catalogInFlight;
  }

  private async fetchCatalogFromDb() {
    const prisma = getPrismaClient();
    const records = await prisma.problem.findMany({
      where: {
        status: "PUBLISHED",
        visibility: "PUBLIC",
        publishedVersionId: { not: null },
      },
      orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        slug: true,
        publishedAt: true,
        publishedVersion: {
          select: {
            title: true,
            difficulty: true,
            tags: {
              select: {
                tag: { select: { slug: true, name: true } },
              },
            },
            topics: {
              select: {
                topic: { select: { slug: true, name: true } },
              },
            },
          },
        },
      },
    });

    const data = records
      .filter((problem) => problem.publishedVersion)
      .map((problem) => ({
        id: problem.id,
        slug: problem.slug,
        title: problem.publishedVersion!.title,
        difficulty: problem.publishedVersion!.difficulty,
        publishedAt: problem.publishedAt,
        tags: problem.publishedVersion!.tags.map((item) => item.tag),
        topics: problem.publishedVersion!.topics.map((item) => item.topic),
      }));

    return {
      data,
      pagination: {
        page: 1,
        limit: data.length,
        total: data.length,
        totalPages: 1,
      },
    };
  }

  async list(query: PublicProblemQuery) {
    const page = this.parseInteger(query.page, 1, "page");
    const limit = this.parseInteger(query.limit, 20, "limit");

    if (page < 1 || page > 1_000_000) {
      throw new BadRequestException("Invalid page.");
    }

    if (limit < 1 || limit > 50) {
      throw new BadRequestException(
        "Limit must be between 1 and 50.",
      );
    }

    const search = query.search?.trim();
    const tag = query.tag?.trim().toLowerCase();

    if (search && search.length > 120) {
      throw new BadRequestException(
        "Search must not exceed 120 characters.",
      );
    }

    if (tag && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tag)) {
      throw new BadRequestException("Invalid tag slug.");
    }

    let difficulty: Difficulty | undefined;

    if (query.difficulty) {
      const normalized = query.difficulty.toUpperCase();

      if (
        !DIFFICULTIES.includes(normalized as Difficulty)
      ) {
        throw new BadRequestException(
          "Invalid difficulty.",
        );
      }

      difficulty = normalized as Difficulty;
    }

    const cacheKey = `${page}|${limit}|${search ?? ""}|${difficulty ?? ""}|${tag ?? ""}`;
    const cached = this.listCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 60_000) {
      return cached.value;
    }

    const existing = this.listInFlight.get(cacheKey);
    if (existing) {
      return existing;
    }

    const promise = this.fetchListFromDb(page, limit, search, difficulty, tag)
      .then((value) => {
        if (this.listCache.size >= 200) {
          const oldest = this.listCache.keys().next().value;
          if (oldest !== undefined) this.listCache.delete(oldest);
        }
        this.listCache.set(cacheKey, { ts: Date.now(), value });
        return value;
      })
      .finally(() => {
        this.listInFlight.delete(cacheKey);
      });

    this.listInFlight.set(cacheKey, promise);
    return promise;
  }

  private async fetchListFromDb(
    page: number,
    limit: number,
    search?: string,
    difficulty?: Difficulty,
    tag?: string,
  ) {

    const prisma = getPrismaClient();

    const versionFilters = [
      ...(difficulty ? [{ difficulty }] : []),
      ...(tag
        ? [
            {
              tags: {
                some: {
                  tag: {
                    is: { slug: tag },
                  },
                },
              },
            },
          ]
        : []),
    ];

    const where = {
      status: "PUBLISHED" as const,
      visibility: "PUBLIC" as const,
      publishedVersionId: { not: null },
      ...(search
        ? {
            OR: [
              {
                slug: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                publishedVersion: {
                  is: {
                    OR: [
                      {
                        title: {
                          contains: search,
                          mode: "insensitive" as const,
                        },
                      },
                      {
                        statement: {
                          contains: search,
                          mode: "insensitive" as const,
                        },
                      },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
      ...(versionFilters.length
        ? {
            publishedVersion: {
              is: {
                AND: versionFilters,
              },
            },
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prisma.problem.count({ where }),

      prisma.problem.findMany({
        where,
        orderBy: [
          { publishedAt: "desc" },
          { id: "asc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          slug: true,
          publishedAt: true,
          publishedVersion: {
            select: {
              title: true,
              difficulty: true,
              tags: {
                select: {
                  tag: {
                    select: {
                      slug: true,
                      name: true,
                    },
                  },
                },
              },
              topics: {
                select: {
                  topic: {
                    select: {
                      slug: true,
                      name: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      data: records
        .filter((problem) => problem.publishedVersion)
        .map((problem) => ({
          id: problem.id,
          slug: problem.slug,
          title: problem.publishedVersion!.title,
          difficulty: problem.publishedVersion!.difficulty,
          publishedAt: problem.publishedAt,
          tags: problem.publishedVersion!.tags.map(
            (item) => item.tag,
          ),
          topics: problem.publishedVersion!.topics.map(
            (item) => item.topic,
          ),
        })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getBySlug(slug: string) {
    const normalizedSlug = slug.trim().toLowerCase();

    if (
      !normalizedSlug ||
      normalizedSlug.length > 160 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug)
    ) {
      throw new NotFoundException("Problem not found.");
    }

    const cached = this.slugCache.get(normalizedSlug);
    if (cached && Date.now() - cached.ts < 300_000) {
      return cached.value;
    }

    const existing = this.slugInFlight.get(normalizedSlug);
    if (existing) {
      return existing;
    }

    const promise = this.fetchBySlugFromDb(normalizedSlug)
      .then((value) => {
        if (this.slugCache.size >= 500) {
          const oldest = this.slugCache.keys().next().value;
          if (oldest !== undefined) this.slugCache.delete(oldest);
        }
        this.slugCache.set(normalizedSlug, { ts: Date.now(), value });
        return value;
      })
      .finally(() => {
        this.slugInFlight.delete(normalizedSlug);
      });

    this.slugInFlight.set(normalizedSlug, promise);
    return promise;
  }

  private async fetchBySlugFromDb(normalizedSlug: string) {
    const prisma = getPrismaClient();

    const problem = await prisma.problem.findFirst({
      where: {
        slug: normalizedSlug,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        publishedVersionId: { not: null },
      },
      select: {
        id: true,
        slug: true,
        publishedAt: true,
        publishedVersion: {
          select: {
            title: true,
            statement: true,
            inputFormat: true,
            outputFormat: true,
            difficulty: true,
            timeLimitMs: true,
            memoryLimitMb: true,
            constraints: {
              orderBy: { sortOrder: "asc" },
              select: {
                label: true,
                description: true,
              },
            },
            examples: {
              orderBy: { sortOrder: "asc" },
              select: {
                input: true,
                output: true,
                explanation: true,
              },
            },
            tags: {
              select: {
                tag: {
                  select: {
                    slug: true,
                    name: true,
                  },
                },
              },
            },
            topics: {
              select: {
                topic: {
                  select: {
                    slug: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!problem?.publishedVersion) {
      throw new NotFoundException("Problem not found.");
    }

    const version = problem.publishedVersion;

    return {
      id: problem.id,
      slug: problem.slug,
      publishedAt: problem.publishedAt,
      title: version.title,
      statement: version.statement,
      inputFormat: version.inputFormat,
      outputFormat: version.outputFormat,
      difficulty: version.difficulty,
      timeLimitMs: version.timeLimitMs,
      memoryLimitMb: version.memoryLimitMb,
      constraints: version.constraints,
      examples: version.examples,
      tags: version.tags.map((item) => item.tag),
      topics: version.topics.map((item) => item.topic),
    };
  }

  private parseInteger(
    value: string | undefined,
    fallback: number,
    field: string,
  ): number {
    if (value === undefined) {
      return fallback;
    }

    if (!/^\d+$/.test(value)) {
      throw new BadRequestException(
        `Invalid ${field}.`,
      );
    }

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed)) {
      throw new BadRequestException(
        `Invalid ${field}.`,
      );
    }

    return parsed;
  }
}
