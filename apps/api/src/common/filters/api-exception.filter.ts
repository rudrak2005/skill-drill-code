import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import type { RequestWithId } from "../middleware/request-id.middleware.js";

type ErrorBody = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: string[];
  };
  requestId: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function codeForStatus(status: number): string {
  const codes: Record<number, string> = {
    400: "BAD_REQUEST",
    401: "UNAUTHENTICATED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    413: "PAYLOAD_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    422: "UNPROCESSABLE_ENTITY",
    429: "RATE_LIMITED",
    503: "SERVICE_UNAVAILABLE",
  };

  if (status >= 500) return "INTERNAL_ERROR";

  return codes[status] ?? "HTTP_ERROR";
}

function defaultMessage(status: number): string {
  if (status >= 500) return "An unexpected server error occurred.";
  if (status === 401) return "Authentication is required.";
  if (status === 403) return "You do not have permission to perform this action.";
  if (status === 404) return "The requested resource was not found.";
  if (status === 429) return "Too many requests. Please try again later.";
  if (status === 503) return "The service is temporarily unavailable.";

  return "The request could not be completed.";
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (process.env.NODE_ENV !== "production") {
  console.error(
    "[api] Exception details:",
    exception instanceof Error
      ? exception.stack ?? exception.message
      : exception,
  );
}
    const { httpAdapter } = this.httpAdapterHost;
    const http = host.switchToHttp();

    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse();

    const hasGetStatus =
      isRecord(exception) &&
      typeof (exception as { getStatus?: unknown }).getStatus === "function";
    const isHttpException = exception instanceof HttpException || hasGetStatus;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    if (isHttpException) {
      status = (exception as HttpException).getStatus();
    } else if (
      isRecord(exception) &&
      typeof exception.statusCode === "number" &&
      exception.statusCode >= 400 &&
      exception.statusCode < 600
    ) {
      status = exception.statusCode;
    } else if (
      isRecord(exception) &&
      typeof exception.status === "number" &&
      exception.status >= 400 &&
      exception.status < 600
    ) {
      status = exception.status;
    }

    const rawResponse = isHttpException
      ? (exception as HttpException).getResponse()
      : undefined;

    const responseRecord = isRecord(rawResponse) ? rawResponse : undefined;

    const explicitCode =
      responseRecord && typeof responseRecord.code === "string"
        ? responseRecord.code
        : undefined;

    const isServerError = status >= 500;

    const rawMessage =
      typeof rawResponse === "string"
        ? rawResponse
        : responseRecord?.message;

    const message =
      status === 400 && explicitCode === "VALIDATION_ERROR"
        ? "Request validation failed."
        : isServerError
          ? "An unexpected server error occurred."
          : typeof rawMessage === "string"
            ? rawMessage
            : defaultMessage(status);

    const rawDetails = responseRecord?.details;
    const details =
      Array.isArray(rawDetails)
        ? rawDetails
            .filter((item): item is string => typeof item === "string")
            .slice(0, 20)
        : Array.isArray(rawMessage)
          ? rawMessage
              .filter((item): item is string => typeof item === "string")
              .slice(0, 20)
          : undefined;

    const body: ErrorBody = {
      success: false,
      error: {
        code: explicitCode ?? codeForStatus(status),
        message,
        ...(details?.length ? { details } : {}),
      },
      requestId: request.requestId ?? "unknown",
    };

    const logRecord = JSON.stringify({
      timestamp: new Date().toISOString(),
      level: isServerError ? "error" : "warn",
      event: "http.request.failed",
      requestId: body.requestId,
      statusCode: status,
      exceptionType:
        exception instanceof Error ? exception.name : "UnknownException",
    });

    if (isServerError) {
      console.error(logRecord);
    } else {
      console.warn(logRecord);
    }

    if (
      (status === 429 || status === 503) &&
      typeof (response as { setHeader?: unknown })?.setHeader === "function"
    ) {
      const explicitRetry =
        responseRecord &&
        typeof responseRecord.retryAfterSeconds === "number" &&
        Number.isFinite(responseRecord.retryAfterSeconds) &&
        responseRecord.retryAfterSeconds > 0
          ? String(Math.ceil(responseRecord.retryAfterSeconds))
          : status === 429
            ? "60"
            : undefined;
      if (explicitRetry) {
        (response as { setHeader: (k: string, v: string) => void }).setHeader(
          "Retry-After",
          explicitRetry,
        );
      }
    }

    httpAdapter.reply(response, body, status);
  }
}