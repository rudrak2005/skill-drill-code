import { Inject, Injectable, OnModuleDestroy, Optional } from "@nestjs/common";
import { Redis } from "ioredis";

const CONTEST_LB_ZSET_PREFIX = "aaei:contest:lb:";
const CONTEST_LB_META_PREFIX = "aaei:contest:lb-meta:";
const SCORE_MULTIPLIER = 1_000_000_000;
const WRONG_ATTEMPT_PENALTY_MINUTES = 5;

export interface ContestProblemSolveState {
  solved: boolean;
  points: number;
  wrongAttempts: number;
  solveMinutes: number;
  acceptedAt: string | null;
}

export interface ContestParticipantStanding {
  userId: string;
  name?: string;
  handle?: string;
  solvedCount: number;
  totalPoints: number;
  penaltyMinutes: number;
  problemStates: Record<string, ContestProblemSolveState>;
  updatedAt: string;
}

export interface LiveContestLeaderboardRow {
  rank: number;
  userId: string;
  name?: string;
  handle?: string;
  solvedCount: number;
  totalPoints: number;
  penaltyMinutes: number;
  compositeScore: number;
  problemStates: Record<string, ContestProblemSolveState>;
  updatedAt: string;
}

export interface ContestAttemptUpdateInput {
  contestSlug: string;
  userId: string;
  problemSlug: string;
  verdict: string;
  points?: number;
  contestStartAt?: Date | string | null;
  submittedAt?: Date | string | null;
  name?: string;
  handle?: string;
}

export interface ContestLeaderboardRedisLike {
  zadd(key: string, score: number, member: string): Promise<unknown>;
  zrevrange(
    key: string,
    start: number,
    stop: number,
    withScores: "WITHSCORES",
  ): Promise<string[]>;
  zcard(key: string): Promise<number>;
  hget(key: string, field: string): Promise<string | null>;
  hset(key: string, field: string, value: string): Promise<unknown>;
  hmget(key: string, ...fields: string[]): Promise<(string | null)[]>;
}

export function encodeCompositeScore(
  totalPoints: number,
  penaltyMinutes: number,
): number {
  const safePoints = Math.max(0, Math.floor(totalPoints));
  const safePenalty = Math.max(0, Math.floor(penaltyMinutes));
  return safePoints * SCORE_MULTIPLIER - safePenalty;
}

@Injectable()
export class ContestLeaderboardRedisService implements OnModuleDestroy {
  private redis: Redis | null = null;
  private readonly customRedis: ContestLeaderboardRedisLike | null;
  private readonly memoryMeta = new Map<
    string,
    Map<string, ContestParticipantStanding>
  >();

  constructor(
    @Optional()
    @Inject("AAEI_CONTEST_LEADERBOARD_REDIS")
    redisClient?: ContestLeaderboardRedisLike,
  ) {
    this.customRedis = redisClient ?? null;
  }

  private getRedis(): ContestLeaderboardRedisLike | null {
    if (this.customRedis) {
      return this.customRedis;
    }
    if (this.redis) {
      return this.redis;
    }
    const url = process.env.REDIS_URL?.trim();
    if (!url) {
      return null;
    }
    try {
      this.redis = new Redis(url, {
        maxRetriesPerRequest: 1,
        enableReadyCheck: false,
        lazyConnect: true,
      });
      this.redis.on("error", () => {
        // Fallback silently to in-memory leaderboard if Redis is unreachable.
      });
      return this.redis;
    } catch {
      return null;
    }
  }

  async recordContestAttempt(
    input: ContestAttemptUpdateInput,
  ): Promise<{
    standing: ContestParticipantStanding;
    compositeScore: number;
  }> {
    const zsetKey = `${CONTEST_LB_ZSET_PREFIX}${input.contestSlug}`;
    const metaKey = `${CONTEST_LB_META_PREFIX}${input.contestSlug}`;

    const existing = await this.loadParticipant(input.contestSlug, input.userId);
    const standing: ContestParticipantStanding = existing ?? {
      userId: input.userId,
      ...(input.name ? { name: input.name } : {}),
      ...(input.handle ? { handle: input.handle } : {}),
      solvedCount: 0,
      totalPoints: 0,
      penaltyMinutes: 0,
      problemStates: {},
      updatedAt: new Date().toISOString(),
    };

    if (input.name) standing.name = input.name;
    if (input.handle) standing.handle = input.handle;

    const currentProblem = standing.problemStates[input.problemSlug] ?? {
      solved: false,
      points: 0,
      wrongAttempts: 0,
      solveMinutes: 0,
      acceptedAt: null,
    };

    const isAccepted = input.verdict === "ACCEPTED";
    const isPenaltyAttempt =
      !isAccepted &&
      input.verdict !== "COMPILE_ERROR" &&
      input.verdict !== "INTERNAL_ERROR";

    if (!currentProblem.solved) {
      if (isAccepted) {
        const startMs = input.contestStartAt
          ? new Date(input.contestStartAt).getTime()
          : Date.now();
        const submittedMs = input.submittedAt
          ? new Date(input.submittedAt).getTime()
          : Date.now();
        const solveMinutes = Math.max(
          0,
          Math.floor((submittedMs - startMs) / 60_000),
        );
        const awardedPoints = Math.max(1, Math.floor(input.points ?? 100));

        currentProblem.solved = true;
        currentProblem.points = awardedPoints;
        currentProblem.solveMinutes = solveMinutes;
        currentProblem.acceptedAt = new Date(submittedMs).toISOString();

        standing.solvedCount += 1;
        standing.totalPoints += awardedPoints;
        standing.penaltyMinutes +=
          solveMinutes +
          currentProblem.wrongAttempts * WRONG_ATTEMPT_PENALTY_MINUTES;
      } else if (isPenaltyAttempt) {
        currentProblem.wrongAttempts += 1;
      }
      standing.problemStates[input.problemSlug] = currentProblem;
    }

    standing.updatedAt = new Date().toISOString();
    const compositeScore = encodeCompositeScore(
      standing.totalPoints,
      standing.penaltyMinutes,
    );

    this.saveMemoryStanding(input.contestSlug, standing);

    const client = this.getRedis();
    if (client) {
      await Promise.all([
        client
          .hset(metaKey, input.userId, JSON.stringify(standing))
          .catch(() => undefined),
        client
          .zadd(zsetKey, compositeScore, input.userId)
          .catch(() => undefined),
      ]);
    }

    return { standing, compositeScore };
  }

  async getLiveLeaderboard(
    contestSlug: string,
    limit = 100,
  ): Promise<{
    contestSlug: string;
    source: "redis" | "memory";
    totalParticipants: number;
    entries: LiveContestLeaderboardRow[];
  }> {
    const safeLimit = Math.min(500, Math.max(1, Math.floor(limit)));
    const zsetKey = `${CONTEST_LB_ZSET_PREFIX}${contestSlug}`;
    const metaKey = `${CONTEST_LB_META_PREFIX}${contestSlug}`;

    const client = this.getRedis();
    if (client) {
      try {
        const [totalParticipants, rawPairs] = await Promise.all([
          client.zcard(zsetKey),
          client.zrevrange(zsetKey, 0, safeLimit - 1, "WITHSCORES"),
        ]);

        if (rawPairs.length > 0) {
          const userIds: string[] = [];
          const scores: number[] = [];
          for (let i = 0; i < rawPairs.length; i += 2) {
            userIds.push(rawPairs[i]!);
            scores.push(Number(rawPairs[i + 1] ?? 0));
          }

          const rawMetas = await client.hmget(metaKey, ...userIds);
          const entries: LiveContestLeaderboardRow[] = userIds.map(
            (userId, idx) => {
              const rawMeta = rawMetas[idx];
              let parsed: ContestParticipantStanding | null = null;
              if (rawMeta) {
                try {
                  parsed = JSON.parse(rawMeta) as ContestParticipantStanding;
                } catch {
                  parsed = null;
                }
              }
              return {
                rank: idx + 1,
                userId,
                ...(parsed?.name ? { name: parsed.name } : {}),
                ...(parsed?.handle ? { handle: parsed.handle } : {}),
                solvedCount: parsed?.solvedCount ?? 0,
                totalPoints: parsed?.totalPoints ?? 0,
                penaltyMinutes: parsed?.penaltyMinutes ?? 0,
                compositeScore: scores[idx] ?? 0,
                problemStates: parsed?.problemStates ?? {},
                updatedAt: parsed?.updatedAt ?? new Date(0).toISOString(),
              };
            },
          );

          return {
            contestSlug,
            source: "redis",
            totalParticipants,
            entries,
          };
        }
      } catch {
        // Fall through to in-memory store.
      }
    }

    const memMap = this.memoryMeta.get(contestSlug);
    if (!memMap || memMap.size === 0) {
      return {
        contestSlug,
        source: "memory",
        totalParticipants: 0,
        entries: [],
      };
    }

    const sorted = [...memMap.values()]
      .map((s) => ({
        standing: s,
        compositeScore: encodeCompositeScore(s.totalPoints, s.penaltyMinutes),
      }))
      .sort((a, b) => b.compositeScore - a.compositeScore);

    return {
      contestSlug,
      source: "memory",
      totalParticipants: sorted.length,
      entries: sorted.slice(0, safeLimit).map((item, idx) => ({
        rank: idx + 1,
        userId: item.standing.userId,
        ...(item.standing.name ? { name: item.standing.name } : {}),
        ...(item.standing.handle ? { handle: item.standing.handle } : {}),
        solvedCount: item.standing.solvedCount,
        totalPoints: item.standing.totalPoints,
        penaltyMinutes: item.standing.penaltyMinutes,
        compositeScore: item.compositeScore,
        problemStates: item.standing.problemStates,
        updatedAt: item.standing.updatedAt,
      })),
    };
  }

  private async loadParticipant(
    contestSlug: string,
    userId: string,
  ): Promise<ContestParticipantStanding | null> {
    const client = this.getRedis();
    if (client) {
      try {
        const raw = await client.hget(
          `${CONTEST_LB_META_PREFIX}${contestSlug}`,
          userId,
        );
        if (raw) {
          return JSON.parse(raw) as ContestParticipantStanding;
        }
      } catch {
        // Fall through to in-memory map.
      }
    }

    return this.memoryMeta.get(contestSlug)?.get(userId) ?? null;
  }

  private saveMemoryStanding(
    contestSlug: string,
    standing: ContestParticipantStanding,
  ): void {
    let map = this.memoryMeta.get(contestSlug);
    if (!map) {
      map = new Map();
      this.memoryMeta.set(contestSlug, map);
    }
    map.set(standing.userId, standing);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined);
      this.redis = null;
    }
  }
}
