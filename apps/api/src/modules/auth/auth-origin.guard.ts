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
    const origin = request.headers.origin;

    // CLI and native clients may not send Origin.
    if (!origin) return true;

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

    let normalizedOrigin = origin;
    try {
      normalizedOrigin = new URL(origin).origin;
    } catch {
      throw new ForbiddenException(
        "Requests from this origin are not allowed.",
      );
    }

    if (!allowedOrigins.includes(normalizedOrigin)) {
      throw new ForbiddenException(
        "Requests from this origin are not allowed.",
      );
    }

    return true;
  }
}