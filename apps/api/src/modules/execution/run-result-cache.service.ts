import { createHash } from "node:crypto";

import { Inject, Injectable, OnModuleDestroy, Optional } from "@nestjs/common";
import { Redis } from "ioredis";
import type {
  ExecutionLanguage,
  ExecutionMode,
  PublicExecutionResult,
} from "@algoarenaai/execution-protocol";

export const RUN_CACHE_TTL_SECONDS = 300;
const RUN_CACHE_KEY_PREFIX = "aaei:run-cache:";
const RUN_STATUS_KEY_PREFIX = "aaei:run-status:";
const MAX_MEMORY_ENTRIES = 256;

export interface RunCacheKeyInput {
  mode: ExecutionMode;
  language: ExecutionLanguage;
  problemSlug?: string | null;
  sourceCode: string;
  stdin: string;
}

export interface CachedRunEntry {
  cachedAt: string;
  result: PublicExecutionResult;
}

interface MemoryCacheEntry {
  expiresAt: number;
  value: string;
}

export interface RunCacheRedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", ttlSeconds: number): Promise<unknown>;
}

export function isCacheableRunMode(mode: ExecutionMode): boolean {
  return mode === "QUICK_RUN" || mode === "SIMULATION_RUN";
}

@Injectable()
export class RunResultCacheService implements OnModuleDestroy {
  private redis: Redis | null = null;
  private readonly customRedis: RunCacheRedisLike | null;
  private readonly memoryFallback = new Map<string, MemoryCacheEntry>();

  constructor(
    @Optional()
    @Inject("AAEI_RUN_CACHE_REDIS")
    redisClient?: RunCacheRedisLike,
  ) {
    this.customRedis = redisClient ?? null;
  }

  private getRedis(): RunCacheRedisLike | null {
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
        // Fallback silently to in-memory cache if Redis is unreachable.
      });
      return this.redis;
    } catch {
      return null;
    }
  }

  buildCacheKey(input: RunCacheKeyInput): string {
    const hash = createHash("sha256")
      .update(
        JSON.stringify({
          mode: input.mode,
          language: input.language,
          problemSlug: input.problemSlug ?? "",
          sourceCode: input.sourceCode,
          stdin: input.stdin,
        }),
      )
      .digest("hex");
    return `${RUN_CACHE_KEY_PREFIX}${hash}`;
  }

  async getCachedRun(input: RunCacheKeyInput): Promise<CachedRunEntry | null> {
    if (!isCacheableRunMode(input.mode)) {
      return null;
    }

    const key = this.buildCacheKey(input);
    const raw = await this.readRaw(key);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as CachedRunEntry;
      if (!parsed || typeof parsed !== "object" || !parsed.result) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  async setCachedRun(
    input: RunCacheKeyInput,
    result: PublicExecutionResult,
    ttlSeconds = RUN_CACHE_TTL_SECONDS,
  ): Promise<void> {
    if (!isCacheableRunMode(input.mode)) {
      return;
    }
    if (result.verdict === "INTERNAL_ERROR") {
      return;
    }

    const key = this.buildCacheKey(input);
    const entry: CachedRunEntry = {
      cachedAt: new Date().toISOString(),
      result,
    };
    await this.writeRaw(key, JSON.stringify(entry), ttlSeconds);
  }

  async storeCachedStatus(
    executionId: string,
    userId: string,
    entry: CachedRunEntry,
    ttlSeconds = RUN_CACHE_TTL_SECONDS,
  ): Promise<void> {
    const key = `${RUN_STATUS_KEY_PREFIX}${executionId}`;
    await this.writeRaw(
      key,
      JSON.stringify({ userId, ...entry }),
      ttlSeconds,
    );
  }

  async getCachedStatus(
    executionId: string,
    userId: string,
  ): Promise<CachedRunEntry | null> {
    const key = `${RUN_STATUS_KEY_PREFIX}${executionId}`;
    const raw = await this.readRaw(key);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as CachedRunEntry & { userId?: string };
      if (!parsed || parsed.userId !== userId || !parsed.result) {
        return null;
      }
      return {
        cachedAt: parsed.cachedAt,
        result: parsed.result,
      };
    } catch {
      return null;
    }
  }

  private async readRaw(key: string): Promise<string | null> {
    const client = this.getRedis();
    if (client) {
      try {
        const val = await client.get(key);
        if (val !== null) {
          return val;
        }
      } catch {
        // Fall through to in-memory cache.
      }
    }

    const mem = this.memoryFallback.get(key);
    if (!mem) {
      return null;
    }
    if (mem.expiresAt <= Date.now()) {
      this.memoryFallback.delete(key);
      return null;
    }
    return mem.value;
  }

  private async writeRaw(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<void> {
    if (this.memoryFallback.size >= MAX_MEMORY_ENTRIES) {
      const oldestKey = this.memoryFallback.keys().next().value;
      if (oldestKey) {
        this.memoryFallback.delete(oldestKey);
      }
    }
    this.memoryFallback.set(key, {
      expiresAt: Date.now() + ttlSeconds * 1000,
      value,
    });

    const client = this.getRedis();
    if (client) {
      await client.set(key, value, "EX", ttlSeconds).catch(() => undefined);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined);
      this.redis = null;
    }
  }
}
