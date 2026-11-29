import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from "@nestjs/common";

import type { Request } from "express";

import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";

type RateLimitRequest = Request & AuthenticatedRequest;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class ExecutionRateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, RateLimitBucket>();

  private readonly windowMs = 60_000;

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<RateLimitRequest>();

    const path = request.path;
    const body = request.body as
      | { kind?: unknown }
      | undefined;

    const isQueueEndpoint = path.endsWith("/jobs");

    const isRunRequest =
      path.endsWith("/run") ||
      (isQueueEndpoint && body?.kind === "RUN");

    const isSubmitRequest =
      path.endsWith("/submit") ||
      (isQueueEndpoint && body?.kind === "SUBMIT");

    let action: "run" | "submit";
    let limit: number;

    if (isRunRequest) {
      action = "run";
      limit = 20;
    } else if (isSubmitRequest) {
      action = "submit";
      limit = 10;
    } else {
      return true;
    }

    const identity =
      request.user?.id ??
      request.ip ??
      request.socket.remoteAddress ??
      "unknown";

    const key = `${identity}:${action}`;
    const now = Date.now();

    if (this.buckets.size > 5_000) {
      for (const [bucketKey, bucket] of this.buckets) {
        if (bucket.resetAt <= now) {
          this.buckets.delete(bucketKey);
        }
      }
    }

    let bucket = this.buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        count: 0,
        resetAt: now + this.windowMs,
      };

      this.buckets.set(key, bucket);
    }

    if (bucket.count >= limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((bucket.resetAt - now) / 1000),
      );

      throw new HttpException(
        `${action === "run" ? "Run" : "Submit"} rate limit exceeded. Try again in ${retryAfterSeconds} seconds.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    bucket.count += 1;

    return true;
  }
}