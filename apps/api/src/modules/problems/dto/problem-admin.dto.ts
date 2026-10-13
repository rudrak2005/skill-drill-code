import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class ReviewProblemDto {
  @IsIn(["APPROVED", "CHANGES_REQUESTED", "REJECTED"])
  decision!: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  note?: string;
}

export class ArchiveProblemDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason!: string;
}

export class SubmitProblemForReviewDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}