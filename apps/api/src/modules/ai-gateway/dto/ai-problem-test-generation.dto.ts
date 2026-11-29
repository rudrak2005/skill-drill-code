import { Transform, Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";

export const AI_PROBLEM_TEST_CATEGORIES = ["NORMAL", "EDGE", "STRESS", "ADVERSARIAL", "PROPERTY"] as const;
export type AiProblemTestCategory = (typeof AI_PROBLEM_TEST_CATEGORIES)[number];

export class AiProblemTestGenerationDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsIn(AI_PROBLEM_TEST_CATEGORIES, { each: true })
  categories?: AiProblemTestCategory[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  casesPerCategory?: number;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  focus?: string;
}
