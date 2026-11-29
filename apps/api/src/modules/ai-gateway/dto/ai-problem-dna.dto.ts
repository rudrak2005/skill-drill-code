import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, MaxLength, MinLength, Matches } from "class-validator";

export const AI_PROBLEM_DNA_DIFFICULTY_CLASSES = [
  "Rookie",
  "Core",
  "Elite",
  "Apex",
  "Quantum",
  "Mindbend",
] as const;
export type AiProblemDnaDifficultyClass = (typeof AI_PROBLEM_DNA_DIFFICULTY_CLASSES)[number];

export class AiProblemDnaDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, {
    message: "sourceId must be a valid UUID.",
  })
  sourceId!: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, {
    message: "patternId must be a valid UUID.",
  })
  patternId?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  focus?: string;

  @IsOptional()
  @IsIn(AI_PROBLEM_DNA_DIFFICULTY_CLASSES, {
    message: "difficultyClass must be Rookie, Core, Elite, Apex, Quantum, or Mindbend.",
  })
  difficultyClass?: AiProblemDnaDifficultyClass;
}
