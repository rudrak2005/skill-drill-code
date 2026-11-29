import { createHash, randomUUID } from "node:crypto";
import { BadRequestException } from "@nestjs/common";

export function normalizeIdempotencyKey(value?: string): string {
  if (value === undefined || value === null || value.trim() === "") {
    return randomUUID();
  }

  const key = value.trim();
  if (key.length > 100 || !/^[A-Za-z0-9._:-]{1,100}$/.test(key)) {
    throw new BadRequestException(
      "Idempotency-Key must be 1-100 characters using letters, digits, dots, underscores, colons, or hyphens.",
    );
  }
  return key;
}

export function createAiRequestHash(input: {
  prompt: string;
  promptKey: string;
  maxOutputTokens: number;
}): string {
  return createHash("sha256")
    .update(JSON.stringify({
      prompt: input.prompt,
      promptKey: input.promptKey,
      maxOutputTokens: input.maxOutputTokens,
    }))
    .digest("hex");
}

export function readBoundedPositiveInt(
  rawValue: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const parsed = Number(rawValue);
  if (
    rawValue === undefined ||
    rawValue.trim() === "" ||
    !Number.isInteger(parsed) ||
    parsed < minimum ||
    parsed > maximum
  ) {
    return fallback;
  }
  return parsed;
}

function readOptionalNonNegativeRate(rawValue: string | undefined): number | null {
  if (rawValue === undefined || rawValue.trim() === "") return null;
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/** Returns an estimated USD cost string, or null until token rates are configured. */
export function estimateCostUsd(
  promptTokens: number | null,
  completionTokens: number | null,
  promptRateUsdPerMillion: number | null = readOptionalNonNegativeRate(
    process.env.AI_INPUT_COST_PER_1M_USD,
  ),
  completionRateUsdPerMillion: number | null = readOptionalNonNegativeRate(
    process.env.AI_OUTPUT_COST_PER_1M_USD,
  ),
): string | null {
  if (
    promptTokens === null ||
    completionTokens === null ||
    promptRateUsdPerMillion === null ||
    completionRateUsdPerMillion === null
  ) {
    return null;
  }

  const cost =
    (promptTokens * promptRateUsdPerMillion +
      completionTokens * completionRateUsdPerMillion) /
    1_000_000;
  return cost.toFixed(8);
}

export function sumNullableTokenValues(
  values: Array<number | null | undefined>,
): number | null {
  const known = values.filter(
    (value): value is number => typeof value === "number" && Number.isFinite(value),
  );
  return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
}

export function sumEstimatedCosts(values: Array<string | number | null | undefined>): string | null {
  const known = values
    .filter((value) => value !== null && value !== undefined && value !== "")
    .map(Number)
    .filter(Number.isFinite);
  return known.length === 0
    ? null
    : known.reduce((total, value) => total + value, 0).toFixed(8);
}
