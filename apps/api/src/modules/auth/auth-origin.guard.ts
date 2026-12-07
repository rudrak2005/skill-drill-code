import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";

@Injectable()
export class AuthOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const method = (request.method ?? "GET").toUpperCase();
    const isStateChanging = !["GET", "HEAD", "OPTIONS"].includes(method);
    const secFetchSite = request.headers["sec-fetch-site"];

    const rawOrigins = [
      ...(process.env.WEB_ORIGIN ?? "http://localhost:3000").split(","),
      ...(process.env.APP_ORIGIN ?? "").split(","),
    ];

    const allowedOrigins = rawOrigins
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => {
        try {
          return new URL(value).origin;
        } catch {
          return value;
        }
      });

    const origin = request.headers.origin;
    let normalizedOrigin: string | null = null;
    if (origin) {
      try {
        normalizedOrigin = new URL(origin).origin;
      } catch {
        throw new ForbiddenException(
          "Requests from this origin are not allowed.",
        );
      }
    }

    if (
      isStateChanging &&
      typeof secFetchSite === "string" &&
      secFetchSite !== "same-origin" &&
      secFetchSite !== "same-site" &&
      secFetchSite !== "none"
    ) {
      // Allow cross-site requests only when the verified Origin matches WEB_ORIGIN / APP_ORIGIN.
      if (!normalizedOrigin || !allowedOrigins.includes(normalizedOrigin)) {
        throw new ForbiddenException(
          "Cross-site state-changing requests are not allowed.",
        );
      }
    }

    // CLI and native clients may not send Origin; block cookie-backed mutations in production without Origin.
    if (!normalizedOrigin) {
      if (
        isStateChanging &&
        process.env.NODE_ENV === "production" &&
        request.headers.cookie
      ) {
        throw new ForbiddenException(
          "Origin header is required for cookie-authenticated mutations.",
        );
      }
      return true;
    }

    if (!allowedOrigins.includes(normalizedOrigin)) {
      throw new ForbiddenException(
        "Requests from this origin are not allowed.",
      );
    }

    return true;
  }
}