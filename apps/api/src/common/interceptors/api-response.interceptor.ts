import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { map, type Observable } from "rxjs";
import type { RequestWithId } from "../middleware/request-id.middleware.js";

type ApiEnvelope = {
  success: boolean;
  requestId?: string;
  data?: unknown;
  error?: unknown;
  message?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isApiEnvelope(value: unknown): value is ApiEnvelope {
  return (
    isRecord(value) &&
    typeof value.success === "boolean" &&
    ("data" in value || "error" in value)
  );
}

@Injectable()
export class ApiResponseInterceptor
  implements NestInterceptor<unknown, ApiEnvelope>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiEnvelope> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithId>();

    return next.handle().pipe(
      map((result: unknown): ApiEnvelope => {
        const requestId = request.requestId ?? "unknown";

        if (isApiEnvelope(result)) {
          return {
            ...result,
            requestId: result.requestId ?? requestId,
          };
        }

        return {
          success: true,
          data: result ?? null,
          requestId,
        };
      }),
    );
  }
}