import {
  BadRequestException,
  ValidationPipe,
} from "@nestjs/common";
import type { ValidationError } from "class-validator";

function flattenErrors(
  errors: ValidationError[],
  parent = "",
): string[] {
  return errors.flatMap((error) => {
    const path = parent
      ? `${parent}.${error.property}`
      : error.property;

    const current = Object.values(error.constraints ?? {}).map(
      (message) => `${path}: ${message}`,
    );

    return [
      ...current,
      ...flattenErrors(error.children ?? [], path),
    ];
  });
}

export function createApiValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,

    validationError: {
      target: false,
      value: false,
    },

    exceptionFactory: (errors: ValidationError[]) =>
      new BadRequestException({
        code: "VALIDATION_ERROR",
        message: "Request validation failed.",
        details: flattenErrors(errors).slice(0, 20),
      }),
  });
}