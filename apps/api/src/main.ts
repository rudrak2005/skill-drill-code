import dotenv from "dotenv";
import { resolve } from "node:path";
import express from "express";

import { HttpAdapterHost, NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module.js";

import { requestIdMiddleware } from "./common/middleware/request-id.middleware.js";
import { StructuredLogger } from "./common/logging/structured-logger.js";
import { ApiResponseInterceptor } from "./common/interceptors/api-response.interceptor.js";
import { ApiExceptionFilter } from "./common/filters/api-exception.filter.js";
import { createApiValidationPipe } from "./common/pipes/api-validation.pipe.js";

dotenv.config({
  path: resolve(process.cwd(), "../../.env"),
  override: false,
});

dotenv.config({
  path: resolve(process.cwd(), ".env"),
  override: false,
});
function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });

  const expressApp = app.getHttpAdapter().getInstance();
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? "1");
  expressApp.set(
    "trust proxy",
    Number.isInteger(trustProxyHops) && trustProxyHops >= 0
      ? trustProxyHops
      : 1,
  );
  expressApp.disable("x-powered-by");
  expressApp.use(express.json({ limit: "512kb" }));
  expressApp.use(express.urlencoded({ extended: true, limit: "512kb" }));

  const structuredLogger = new StructuredLogger();
  app.useLogger(structuredLogger);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      hsts: {
        maxAge: 31_536_000,
        includeSubDomains: true,
        preload: true,
      },
      crossOriginResourcePolicy: { policy: "same-site" },
      referrerPolicy: { policy: "no-referrer" },
    }),
  );
  app.use(cookieParser());

  const nodeEnv = process.env.NODE_ENV ?? "development";
  const isDevelopment = nodeEnv === "development";

  const configuredWebOrigin =
    process.env.WEB_ORIGIN ??
    (isDevelopment ? "http://localhost:3000" : "");

  const configuredOrigins: string[] = [
    ...configuredWebOrigin.split(","),
    ...(process.env.APP_ORIGIN ?? "").split(","),
    ...(isDevelopment
      ? [
          "http://localhost:3000",
          "http://127.0.0.1:3000",
        ]
      : []),
  ];

  const allowedOrigins = [
    ...new Set(
      configuredOrigins
        .map((origin) => origin.trim())
        .filter(Boolean)
        .map(normalizeOrigin)
        .filter((origin): origin is string => origin !== null),
    ),
  ];

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: [
      "GET",
      "HEAD",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],
    allowedHeaders: [
      "Accept",
      "Content-Type",
      "Authorization",
      "X-Request-Id",
      "X-CSRF-Token",
      "Idempotency-Key",
    ],
    optionsSuccessStatus: 204,
  });

  app.setGlobalPrefix("api/v1");

  app.use(requestIdMiddleware);

  app.useGlobalPipes(createApiValidationPipe());

  app.useGlobalInterceptors(new ApiResponseInterceptor());

  app.useGlobalFilters(
    new ApiExceptionFilter(app.get(HttpAdapterHost)),
  );

  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? "4000");

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      "PORT must be an integer between 1 and 65535.",
    );
  }

  const host = process.env.HOST ?? "0.0.0.0";

  const httpServer = await app.listen(port, host);
  httpServer.requestTimeout = 30_000;
  httpServer.headersTimeout = 15_000;
  httpServer.keepAliveTimeout = 5_000;

  structuredLogger.log(
    `API listening on ${host}:${port}`,
    "Bootstrap",
  );
}

void bootstrap().catch((error: unknown) => {
  const record = {
    timestamp: new Date().toISOString(),
    level: "fatal",
    event: "api.bootstrap.failed",
    exceptionType:
      error instanceof Error ? error.name : "UnknownException",
  };

  console.error(JSON.stringify(record));
  process.exitCode = 1;
});
