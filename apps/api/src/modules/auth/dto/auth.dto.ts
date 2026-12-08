import { Transform } from "class-transformer";
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class RegisterDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC").toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(({ value }) =>
    typeof value === "string"
      ? value.trim().replace(/^@+/, "").normalize("NFC").toLowerCase()
      : value,
  )
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9_-]{3,30}$/, {
    message: "Username must be 3-30 lowercase letters, numbers, underscores, or hyphens.",
  })
  username?: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC") : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

export class LoginDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC").toLowerCase() : value,
  )
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(254)
  email?: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC").toLowerCase() : value,
  )
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(254)
  identifier?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class EmailDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC").toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class TokenDto {
  @IsString()
  @Length(32, 256)
  token!: string;
}

export class VerifyEmailOtpDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC").toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Matches(/^\d{6}$/, {
    message: "OTP must be a 6-digit code.",
  })
  otp!: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword!: string;
}

export class ResetPasswordOtpDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC").toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Matches(/^\d{6}$/, {
    message: "OTP must be a 6-digit code.",
  })
  otp!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword!: string;
}