import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from "class-validator";
import type { AiTranslationTarget } from "../ai-translation.utils.js";

export class AiTranslationDto {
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
  @MaxLength(3_500)
  problemStatement!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  problemConstraints?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1_400)
  examples?: string;

  @IsIn(["ENGLISH", "HINDI", "HINGLISH"])
  targetLanguage!: AiTranslationTarget;
}
