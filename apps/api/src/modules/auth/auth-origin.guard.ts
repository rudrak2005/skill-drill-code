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

    const allowedOrigins = (
      process.env.WEB_ORIGIN ?? "http://localhost:3000"
    )
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    if (!allowedOrigins.includes(origin)) {
      throw new ForbiddenException(
        "Requests from this origin are not allowed.",
      );
    }

    return true;
  }
}