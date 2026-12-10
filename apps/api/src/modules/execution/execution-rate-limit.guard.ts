import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleDestroy,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { Redis } from "ioredis";

import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";

type RateLimitRequest = Request & AuthenticatedRequest;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export type ExecutionRateAction = "run" | "submit" | "cancel" | "read";

export const EXECUTION_RATE_LIMITS: Readonly<
  Record<ExecutionRateAction, { limit: number; windowMs: number }>
> = {
  run: { limit: 20, windowMs: 60_000 },
  submit: { limit: 10, windowMs: 60_000 },
  cancel: { limit: 30, windowMs: 60_000 },
  read: { limit: 120, windowMs: 60_000 },
};

const REDIS_FIXED_WINDOW_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("PTTL", KEYS[1])
if ttl < 0 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

@Injectable()
export class RedisExecutionRateLimitGuard
  implements CanActivate, OnModuleDestroy
{
  private readonly fallbackBuckets = new Map<string, RateLimitBucket>();
  private redis?: Redis;

  private getRedisClient(): Redis | undefined {
    if (this.redis) {
      return this.redis;
    }
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      return undefined;
    }
    const client = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    client.on("error", (err: Error) => {
      console.warn(
        "[ExecutionRateLimit] Redis error, falling back to local window:",
        err.name || "RedisError",
      );
    });
    this.redis = client;
    return client;
  }

  resolveAction(request: RateLimitRequest): ExecutionRateAction | null {
    const method = (request.method ?? "GET").toUpperCase();
    const path = (request.path ?? "").toLowerCase();

    if (method === "POST") {
      if (path.endsWith("/run")) return "run";
      if (path.endsWith("/submit")) return "submit";
      if (path.endsWith("/cancel")) return "cancel";
      return "submit";
    }

    if (method === "GET") {
      return "read";
    }

    return null;
  }

  private resolveIdentity(request: RateLimitRequest): string {
    if (request.user?.id) {
      return `user:${request.user.id}`;
    }
    const forwarded = request.headers?.["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
      const firstIp = forwarded.split(",")[0]?.trim();
      if (firstIp) return `ip:${firstIp}`;
    }
    const ip = request.ip ?? request.socket?.remoteAddress ?? "unknown";
    return `ip:${ip}`;
  }

  private evaluateMemoryBucket(
    key: string,
    windowMs: number,
    now: number,
  ): { count: number; ttlMs: number } {
    if (this.fallbackBuckets.size > 5_000) {
      for (const [bucketKey, bucket] of this.fallbackBuckets) {
        if (bucket.resetAt <= now) {
          this.fallbackBuckets.delete(bucketKey);
        }
      }
    }

    let bucket = this.fallbackBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.fallbackBuckets.set(key, bucket);
    }

    bucket.count += 1;
    return {
      count: bucket.count,
      ttlMs: Math.max(1, bucket.resetAt - now),
    };
  }

  async checkQuota(
    identity: string,
    action: ExecutionRateAction,
    now = Date.now(),
  ): Promise<{
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAtEpochSeconds: number;
    retryAfterSeconds: number;
  }> {
    const { limit, windowMs } = EXECUTION_RATE_LIMITS[action];
    const redisKey = `aaei:ratelimit:${action}:${identity}`;

    let count: number | undefined;
    let ttlMs: number | undefined;

    const redis = this.getRedisClient();
    if (redis) {
      try {
        const res = (await redis.eval(
          REDIS_FIXED_WINDOW_LUA,
          1,
          redisKey,
          String(windowMs),
        )) as [number, number];
        if (Array.isArray(res) && res.length === 2) {
          count = Number(res[0]);
          ttlMs = Math.max(1, Number(res[1]));
        }
      } catch {
        // Degrade gracefully to local memory bucket if Redis is momentarily unavailable.
      }
    }

    if (count === undefined || ttlMs === undefined) {
      const fallback = this.evaluateMemoryBucket(
        `${identity}:${action}`,
        windowMs,
        now,
      );
      count = fallback.count;
      ttlMs = fallback.ttlMs;
    }

    const allowed = count <= limit;
    const remaining = Math.max(0, limit - count);
    const resetAtEpochSeconds = Math.ceil((now + ttlMs) / 1000);
    const retryAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000));

    return {
      allowed,
      limit,
      remaining,
      resetAtEpochSeconds,
      retryAfterSeconds,
    };
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<RateLimitRequest>();
    const response = http.getResponse<Response>();

    const action = this.resolveAction(request);
    if (!action) {
      return true;
    }

    const identity = this.resolveIdentity(request);
    const quota = await this.checkQuota(identity, action);

    if (typeof response?.setHeader === "function") {
      response.setHeader("X-RateLimit-Limit", String(quota.limit));
      response.setHeader("X-RateLimit-Remaining", String(quota.remaining));
      response.setHeader(
        "X-RateLimit-Reset",
        String(quota.resetAtEpochSeconds),
      );
    }

    if (!quota.allowed) {
      if (typeof response?.setHeader === "function") {
        response.setHeader("Retry-After", String(quota.retryAfterSeconds));
      }

      throw new HttpException(
        {
          code: "RATE_LIMITED",
          message: `Execution ${action} rate limit exceeded. Try again in ${quota.retryAfterSeconds} seconds.`,
          retryAfterSeconds: quota.retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis && this.redis.status !== "end") {
      this.redis.disconnect();
    }
  }
}
