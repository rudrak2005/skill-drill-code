import {
  Injectable,
  HttpException,
  HttpStatus,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";

type ThrottledRequest = {
  user?: { id?: unknown };
  ip?: unknown;
  method?: unknown;
  path?: unknown;
  originalUrl?: unknown;
  baseUrl?: unknown;
  route?: { path?: unknown };
};

type RateBucket = { count: number; resetAt: number };

/**
 * Per-process fallback limiter for AI routes.
 * AuthenticationGuard runs first, so authenticated user IDs are the primary tracker.
 * For multi-instance deployments, move this bucket store to shared Redis storage.
 */
@Injectable()
export class AiUserThrottlerGuard implements CanActivate {
  private readonly buckets = new Map<string, RateBucket>();
  private readonly windowMs = 60_000;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ThrottledRequest>();
    const now = Date.now();
    const method = typeof request.method === "string" ? request.method.toUpperCase() : "GET";
    const routePath = typeof request.route?.path === "string"
      ? request.route.path
      : typeof request.path === "string"
        ? request.path
        : typeof request.originalUrl === "string"
          ? request.originalUrl
          : "";
    const baseUrl = typeof request.baseUrl === "string" ? request.baseUrl : "";
    const normalizedPath = `${baseUrl}/${routePath}`
      .split("?")[0]
      .replace(/\\/g, "/")
      .replace(/\/{2,}/g, "/")
      .replace(/\/jobs\/[^/]+\/?$/, "/jobs/:id")
      .replace(/\/$/, "") || "/";

    // Generate and enqueue are expensive operations; status polling has a higher allowance.
    let limit = 6;
    if (method === "GET" && /(?:^|\/)jobs\/:id$/.test(normalizedPath)) {
      limit = 30;
    }

    const userId = request.user?.id;
    const tracker = typeof userId === "string" && userId.trim()
      ? `user:${userId}`
      : typeof request.ip === "string" && request.ip.trim()
        ? `ip:${request.ip}`
        : "ip:unknown";
    const bucketKey = `${tracker}:${method}:${normalizedPath}`;

    let bucket = this.buckets.get(bucketKey);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(bucketKey, bucket);
    }

    if (bucket.count >= limit) {
      throw new HttpException("Too many AI requests. Please retry after the rate limit window.", HttpStatus.TOO_MANY_REQUESTS);
    }
    bucket.count += 1;

    // Bound stale bookkeeping if many distinct authenticated identities hit the API.
    if (this.buckets.size > 2_000) {
      for (const [key, value] of this.buckets) {
        if (value.resetAt <= now) this.buckets.delete(key);
      }
    }

    return true;
  }
}