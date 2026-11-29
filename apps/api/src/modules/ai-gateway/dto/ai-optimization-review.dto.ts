import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from "class-validator";
import type { AiCodeReviewLanguage } from "../ai-code-review.utils.js";

export class AiOptimizationReviewDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @Matches(/^[a-z0-9][a-z0-9-]*$/i, {
    message: "problemSlug must contain only letters, digits, and hyphens.",
  })
  problemSlug!: string;

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  problemTitle!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(3_000)
  problemStatement!: string;

  @IsOptional()
  @IsString()
  @MaxLength(700)
  problemConstraints?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  examples?: string;

  @IsIn(["CPP", "PYTHON", "JAVASCRIPT", "JAVA"])
  language!: AiCodeReviewLanguage;

  @IsString()
  @MinLength(1)
  @MaxLength(6_000)
  currentCode!: string;
}
