import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

export const problemDifficulties = [
  "ROOKIE",
  "CORE",
  "ELITE",
  "APEX",
  "QUANTUM",
  "MINDBEND",
] as const;

export const problemLanguages = [
  "CPP",
  "PYTHON",
  "JAVASCRIPT",
  "JAVA",
] as const;

export const problemVisibilities = [
  "PRIVATE",
  "ORGANIZATION",
  "PUBLIC",
] as const;

export const testCaseVisibilities = [
  "SAMPLE",
  "HIDDEN",
] as const;

export class ProblemConstraintDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  description!: string;
}

export class ProblemExampleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  input!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  output!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  explanation?: string;
}

export class ProblemTestCaseDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100000)
  input!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100000)
  expectedOutput!: string;

  @IsIn(testCaseVisibilities)
  visibility!: (typeof testCaseVisibilities)[number];
}

export class ProblemReferenceSolutionDto {
  @IsIn(problemLanguages)
  language!: (typeof problemLanguages)[number];

  @IsString()
  @MinLength(1)
  @MaxLength(100000)
  sourceCode!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  timeComplexity?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  spaceComplexity?: string;
}

export class ProblemHintDto {
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  content!: string;
}

export class ProblemEditorialDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100000)
  content!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  timeComplexity?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  spaceComplexity?: string;
}

export class CreateProblemDraftDto {
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(160)
  slug!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title!: string;

  @IsString()
  @MinLength(20)
  @MaxLength(100000)
  statement!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  inputFormat!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  outputFormat!: string;

  @IsIn(problemDifficulties)
  difficulty!: (typeof problemDifficulties)[number];

  @IsOptional()
  @IsIn(problemVisibilities)
  visibility?: (typeof problemVisibilities)[number];

  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @IsInt()
  @Min(100)
  @Max(60000)
  timeLimitMs!: number;

  @IsInt()
  @Min(16)
  @Max(4096)
  memoryLimitMb!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProblemConstraintDto)
  constraints!: ProblemConstraintDto[];

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProblemExampleDto)
  examples!: ProblemExampleDto[];

  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => ProblemTestCaseDto)
  testCases!: ProblemTestCaseDto[];

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProblemReferenceSolutionDto)
  referenceSolutions!: ProblemReferenceSolutionDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProblemHintDto)
  hints?: ProblemHintDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => ProblemEditorialDto)
  editorial?: ProblemEditorialDto;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  topicIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  tagIds?: string[];
}