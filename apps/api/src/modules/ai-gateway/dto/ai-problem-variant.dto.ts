import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export const AI_PROBLEM_VARIANT_TYPES = [
  "DOMAIN",
  "CONSTRAINT",
  "OBJECTIVE",
  "DATA_MODEL",
  "SIMULATION",
  "INTERVIEW",
] as const;
export type AiProblemVariantType = (typeof AI_PROBLEM_VARIANT_TYPES)[number];

export const AI_PROBLEM_VARIANT_DIFFICULTY_CLASSES = [
  "Rookie",
  "Core",
  "Elite",
  "Apex",
  "Quantum",
  "Mindbend",
] as const;
export type AiProblemVariantDifficultyClass = (typeof AI_PROBLEM_VARIANT_DIFFICULTY_CLASSES)[number];

export class AiProblemVariantDto {
  @IsIn(AI_PROBLEM_VARIANT_TYPES, {
    message: "variantType must be DOMAIN, CONSTRAINT, OBJECTIVE, DATA_MODEL, SIMULATION, or INTERVIEW.",
  })
  variantType!: AiProblemVariantType;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  focus?: string;

  @IsOptional()
  @IsIn(AI_PROBLEM_VARIANT_DIFFICULTY_CLASSES, {
    message: "difficultyClass must be Rookie, Core, Elite, Apex, Quantum, or Mindbend.",
  })
  difficultyClass?: AiProblemVariantDifficultyClass;
}
