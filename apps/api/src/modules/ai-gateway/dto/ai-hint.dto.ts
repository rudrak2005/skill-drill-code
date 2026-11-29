import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import {
  type AiHintLanguage,
  type AiHintStage,
} from "../ai-hints.utils.js";

export class AiHintDto {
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
  @MaxLength(500)
  example?: string;

  @IsIn(["DIRECTION", "OBSERVATION", "ALGORITHM", "PSEUDOCODE"])
  stage!: AiHintStage;

  @IsIn(["CPP", "PYTHON", "JAVASCRIPT", "JAVA"])
  language!: AiHintLanguage;

  @IsOptional()
  @IsString()
  @MaxLength(1_800)
  currentCode?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(650, { each: true })
  previousHints?: string[];
}
