import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import type { ApiResponse, HealthData } from "../../http/types.js";
import type { ApiConfig } from "../../config/env.js";
export function handleHealthRequest(
  _request: IncomingMessage,
  response: ServerResponse,
  config: ApiConfig,
): void {
  const body: ApiResponse<HealthData> = {
    success: true,
    data: {
      service: "api",
      status: "ok",
      version: config.version,
      environment: config.nodeEnv,
    },
    message: "API is healthy",
    error: null,
    requestId: randomUUID(),
  };

  response.writeHead(200, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(JSON.stringify(body));
}
