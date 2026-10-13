import type { LoggerService } from "@nestjs/common";

type LogLevel = "info" | "warn" | "error" | "debug" | "verbose" | "fatal";

export class StructuredLogger implements LoggerService {
  log(message: unknown, ...optionalParams: unknown[]): void {
    this.write("info", message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.write("warn", message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.write("error", message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.write("debug", message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.write("verbose", message, optionalParams);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.write("fatal", message, optionalParams);
  }

  private write(
    level: LogLevel,
    message: unknown,
    optionalParams: unknown[],
  ): void {
    const params = [...optionalParams];

    // Nest commonly passes the logger context as its last string argument.
    const last = params.at(-1);
    const context = typeof last === "string" ? params.pop() : undefined;

    const record = {
      timestamp: new Date().toISOString(),
      level,
      message:
        typeof message === "string"
          ? message
          : this.safeSerialize(message),
      ...(typeof context === "string" ? { context } : {}),
    };

    const line = JSON.stringify(record);

    if (level === "error" || level === "fatal") {
      console.error(line);
    } else if (level === "warn") {
      console.warn(line);
    } else {
      console.log(line);
    }
  }

  private safeSerialize(value: unknown): string {
    if (value instanceof Error) {
      return `${value.name}: ${value.message}`;
    }

    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return "[unserializable log message]";
    }
  }
}