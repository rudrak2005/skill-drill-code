import { randomUUID } from "node:crypto";
import type {
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from "express";

export type RequestWithId = Request & {
  requestId: string;
};

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export const requestIdMiddleware: RequestHandler = (
  request: Request,
  response: Response,
  next: NextFunction,
): void => {
  const requestWithId = request as RequestWithId;
  const incomingId = request.header("x-request-id");

  requestWithId.requestId =
    incomingId && REQUEST_ID_PATTERN.test(incomingId)
      ? incomingId
      : randomUUID();

  response.setHeader("X-Request-Id", requestWithId.requestId);

  const startedAt = process.hrtime.bigint();

  response.on("finish", () => {
    const durationMs =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;

    const record = {
      timestamp: new Date().toISOString(),
      level:
        response.statusCode >= 500
          ? "error"
          : response.statusCode >= 400
            ? "warn"
            : "info",
      event: "http.request.completed",
      requestId: requestWithId.requestId,
      method: request.method,
      path: request.path,
      statusCode: response.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    };

    const output = JSON.stringify(record);

    if (response.statusCode >= 500) {
      console.error(output);
    } else if (response.statusCode >= 400) {
      console.warn(output);
    } else {
      console.log(output);
    }
  });

  next();
};