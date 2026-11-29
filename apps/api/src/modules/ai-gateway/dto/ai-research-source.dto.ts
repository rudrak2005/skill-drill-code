import { Transform } from "class-transformer";
import { IsIn, IsISO8601, IsOptional, IsString, IsUrl, MaxLength, MinLength } from "class-validator";

export const AI_RESEARCH_SOURCE_TYPES = ["ARTICLE", "PAPER", "DOCUMENT", "MANUAL", "OTHER"] as const;
export type AiResearchSourceType = (typeof AI_RESEARCH_SOURCE_TYPES)[number];

export class AiResearchSourceDto {
  @IsIn(AI_RESEARCH_SOURCE_TYPES)
  sourceType!: AiResearchSourceType;

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  title!: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsUrl({ protocols: ["http", "https"], require_protocol: true })
  @MaxLength(2048)
  canonicalUrl?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(180)
  publisher?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(180)
  author?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  publishedAt?: string;

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(10_000)
  contentText!: string;
}
