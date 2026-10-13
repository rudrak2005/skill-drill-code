import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { OnboardingFieldsDto } from "./onboarding.dto.js";
import { describe, expect, it } from "@jest/globals";

const validPreferences = {
  goal: "placement",
  target: "job-ready",
  experienceLevel: "beginner",
  programmingLanguages: ["cpp", "python"],
  dailyGoalMinutes: 30,
  preferredLanguage: "en",
  learningLanguage: "hinglish",
  preferredTrack: "dsa",
  learningStyle: "balanced",
  preferredDifficulty: "Core",
};

describe("OnboardingFieldsDto", () => {
  it("accepts valid onboarding preferences", async () => {
    const dto = plainToInstance(
      OnboardingFieldsDto,
      validPreferences,
    );

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it("rejects unsupported daily study time", async () => {
    const dto = plainToInstance(OnboardingFieldsDto, {
      ...validPreferences,
      dailyGoalMinutes: 17,
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === "dailyGoalMinutes"))
      .toBe(true);
  });

  it("rejects unsupported product difficulty", async () => {
    const dto = plainToInstance(OnboardingFieldsDto, {
      ...validPreferences,
      preferredDifficulty: "SuperEasy",
    });

    const errors = await validate(dto);

    expect(
      errors.some((error) => error.property === "preferredDifficulty"),
    ).toBe(true);
  });

  it("requires at least one programming language", async () => {
    const dto = plainToInstance(OnboardingFieldsDto, {
      ...validPreferences,
      programmingLanguages: [],
    });

    const errors = await validate(dto);

    expect(
      errors.some((error) => error.property === "programmingLanguages"),
    ).toBe(true);
  });
});