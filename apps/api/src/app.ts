import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";

import type { ApiConfig } from "./config/env.js";
import { handleHealthRequest } from "./modules/health/health.js";
import type { ApiResponse } from "./http/types.js";

import { checkDatabaseConnection } from "@algoarenaai/database";

function sendJson<T>(
  response: ServerResponse,
  status: number,
  body: ApiResponse<T>,
): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });

  response.end(JSON.stringify(body));
}

async function handleReadiness(
  response: ServerResponse,
  config: ApiConfig,
): Promise<void> {
  const requestId = randomUUID();

  try {
    await checkDatabaseConnection();

    sendJson(response, 200, {
      success: true,
      data: {
        service: "api",
        status: "ok",
        database: "connected",
        version: config.version,
        environment: config.nodeEnv,
      },
      message: "API and database are ready",
      error: null,
      requestId,
    });
  } catch {
    sendJson(response, 503, {
      success: false,
      data: null,
      message: "Service temporarily unavailable",
      error: {
        code: "DATABASE_UNAVAILABLE",
        details: [],
      },
      requestId,
    });
  }
}

export function createApp(config: ApiConfig) {
  return (
    request: IncomingMessage,
    response: ServerResponse,
  ): void => {
    const method = request.method ?? "GET";
    const url = new URL(
      request.url ?? "/",
      "http://localhost",
    );

    if (
      method === "GET" &&
      url.pathname === "/api/v1/health"
    ) {
      handleHealthRequest(request, response, config);
      return;
    }

    if (
      method === "GET" &&
      url.pathname === "/api/v1/health/ready"
    ) {
      void handleReadiness(response, config);
      return;
    }

    sendJson(response, 404, {
      success: false,
      data: null,
      message: "Route not found",
      error: {
        code: "NOT_FOUND",
        details: [],
      },
      requestId: randomUUID(),
    });
  };
}