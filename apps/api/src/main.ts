
import { HttpAdapterHost, NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module.js";

import { requestIdMiddleware } from "./common/middleware/request-id.middleware.js";
import { StructuredLogger } from "./common/logging/structured-logger.js";
import { ApiResponseInterceptor } from "./common/interceptors/api-response.interceptor.js";
import { ApiExceptionFilter } from "./common/filters/api-exception.filter.js";
import { createApiValidationPipe } from "./common/pipes/api-validation.pipe.js";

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
  });

  const structuredLogger = new StructuredLogger();
  app.useLogger(structuredLogger);

  // Parse cookies for authentication and session handling.
  app.use(cookieParser());

  // Read frontend origins from environment variables.
  const configuredOrigins: string[] = [
    ...(process.env.WEB_ORIGIN ?? "http://localhost:3000").split(","),
    ...(process.env.APP_ORIGIN ?? "").split(","),
  ];

  // Normalize and deduplicate allowed origins.
  const allowedOrigins: string[] = [
    ...new Set(
      configuredOrigins
        .map((origin) => origin.trim())
        .filter(Boolean)
        .map(normalizeOrigin)
        .filter((origin): origin is string => origin !== null),
    ),
  ];

  // Configure CORS exactly once.
  // Using a static origin list avoids implicit-any callback parameters.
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
    ],
    optionsSuccessStatus: 204,
  });

  // Keep exactly one global API prefix.
  app.setGlobalPrefix("api/v1");

  // Request IDs must exist before controllers, interceptors and filters.
  app.use(requestIdMiddleware);

  app.useGlobalPipes(createApiValidationPipe());

  app.useGlobalInterceptors(new ApiResponseInterceptor());

  app.useGlobalFilters(
    new ApiExceptionFilter(app.get(HttpAdapterHost)),
  );

  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? "4000");

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  const host = process.env.HOST ?? "0.0.0.0";

  await app.listen(port, host);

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
