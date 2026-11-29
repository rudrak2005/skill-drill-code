import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { PartialType } from "@nestjs/mapped-types";

export const ONBOARDING_GOALS = [
  "placement",
  "internship",
  "coding-interviews",
  "competitive-programming",
  "university-exams",
  "project-building",
] as const;

export const ONBOARDING_TARGETS = [
  "job-ready",
  "solve-100-problems",
  "contest-rating",
  "portfolio-projects",
  "exam-readiness",
] as const;

export const EXPERIENCE_LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
] as const;

export const PROGRAMMING_LANGUAGES = [
  "cpp",
  "python",
  "javascript",
  "java",
] as const;

export const INTERFACE_LANGUAGES = [
  "en",
  "hi",
  "hinglish",
] as const;

export const LEARNING_TRACKS = [
  "dsa",
  "competitive-programming",
  "web-development",
  "system-design",
  "placement-prep",
] as const;

export const LEARNING_STYLES = [
  "guided",
  "practice-first",
  "balanced",
] as const;

// These must match SkillDrillCode's product-native difficulty labels.
export const PRODUCT_DIFFICULTIES = [
  "Rookie",
  "Core",
  "Elite",
  "Apex",
  "Quantum",
  "Mindbend",
] as const;

export class OnboardingFieldsDto {
  @IsString()
  @IsIn(ONBOARDING_GOALS)
  goal!: (typeof ONBOARDING_GOALS)[number];

  @IsString()
  @IsIn(ONBOARDING_TARGETS)
  target!: (typeof ONBOARDING_TARGETS)[number];

  @IsString()
  @IsIn(EXPERIENCE_LEVELS)
  experienceLevel!: (typeof EXPERIENCE_LEVELS)[number];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsIn(PROGRAMMING_LANGUAGES, { each: true })
  programmingLanguages!: (typeof PROGRAMMING_LANGUAGES)[number][];

  @Type(() => Number)
  @IsInt()
  @IsIn([15, 30, 45, 60, 90, 120])
  dailyGoalMinutes!: number;

  @IsString()
  @IsIn(INTERFACE_LANGUAGES)
  preferredLanguage!: (typeof INTERFACE_LANGUAGES)[number];

  @IsString()
  @IsIn(INTERFACE_LANGUAGES)
  learningLanguage!: (typeof INTERFACE_LANGUAGES)[number];

  @IsString()
  @IsIn(LEARNING_TRACKS)
  preferredTrack!: (typeof LEARNING_TRACKS)[number];

  @IsString()
  @IsIn(LEARNING_STYLES)
  learningStyle!: (typeof LEARNING_STYLES)[number];

  @IsString()
  @IsIn(PRODUCT_DIFFICULTIES)
  preferredDifficulty!: (typeof PRODUCT_DIFFICULTIES)[number];
}

export class UpdateOnboardingDto extends PartialType(
  OnboardingFieldsDto,
) {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(4)
  onboardingStep?: number;
}

export class CompleteOnboardingDto extends OnboardingFieldsDto {
  // Completion always needs every preference field.
}

export const ONBOARDING_STEP_COUNT = 5;