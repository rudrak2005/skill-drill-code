import { BadRequestException } from "@nestjs/common";
import type { ArgumentMetadata } from "@nestjs/common";
import { IsNotEmpty, IsString } from "class-validator";
import { createApiValidationPipe } from "./api-validation.pipe";

class ValidationProbeDto {
  @IsString()
  @IsNotEmpty()
  name!: string;
}

describe("createApiValidationPipe", () => {
  const pipe = createApiValidationPipe();

  const metadata: ArgumentMetadata = {
    type: "body",
    metatype: ValidationProbeDto,
    data: undefined,
  };

  it("accepts a valid DTO", async () => {
    const value = await pipe.transform(
      { name: "SkillDrillCode" },
      metadata,
    );

    expect(value).toBeInstanceOf(ValidationProbeDto);
    expect(value.name).toBe("SkillDrillCode");
  });

  it("rejects invalid values with a validation error envelope payload", async () => {
    let capturedError: unknown;

    try {
      await pipe.transform({ name: 42 }, metadata);
    } catch (error) {
      capturedError = error;
    }

    expect(capturedError).toBeInstanceOf(BadRequestException);

    const response = (
      capturedError as BadRequestException
    ).getResponse();

    expect(response).toMatchObject({
      code: "VALIDATION_ERROR",
      message: "Request validation failed.",
    });
  });

  it("rejects undeclared fields", async () => {
    await expect(
      pipe.transform(
        { name: "SkillDrillCode", unexpectedField: "not allowed" },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});