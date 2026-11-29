import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class AiProblemReviewSubmitDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}

export class AiProblemReviewDecisionDto {
  @IsIn(["APPROVE", "REJECT"])
  decision!: "APPROVE" | "REJECT";

  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  comment!: string;
}

export class AiProblemPublishDto {
  @IsIn(["PUBLISH"])
  confirmation!: "PUBLISH";
}
