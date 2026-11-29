import { Transform, Type } from "class-transformer";
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class AiGenerateDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(12_000)
  @Matches(/\S/, { message: "prompt must not be blank." })
  @Matches(/^[^\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]*$/u, {
    message: "prompt contains unsupported control characters.",
  })
  prompt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9][a-z0-9._-]*$/i, {
    message: "promptKey must contain only letters, digits, dots, underscores, or hyphens.",
  })
  promptKey?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4096)
  maxOutputTokens?: number;
}
