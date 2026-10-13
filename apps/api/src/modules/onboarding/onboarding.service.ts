import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";

import type {
  CompleteOnboardingDto,
  UpdateOnboardingDto,
} from "./dto/onboarding.dto.js";

const ONBOARDING_SELECT = {
  goal: true,
  target: true,
  experienceLevel: true,
  programmingLanguages: true,
  dailyGoalMinutes: true,
  preferredLanguage: true,
  learningLanguage: true,
  preferredTrack: true,
  learningStyle: true,
  preferredDifficulty: true,
  onboardingStep: true,
  onboardingComplete: true,
} as const;

@Injectable()
export class OnboardingService {
  private readonly prisma = getPrismaClient();

  async getState(userId: string) {
    const profile = await this.ensureProfile(userId);

    return {
      profile,
      nextStep: profile.onboardingStep,
      completed: profile.onboardingComplete,
    };
  }

  async saveProgress(
    userId: string,
    dto: UpdateOnboardingDto,
  ) {
    await this.ensureProfile(userId);

    const data = {
      ...(dto.goal != null ? { goal: dto.goal } : {}),
      ...(dto.target != null ? { target: dto.target } : {}),
      ...(dto.experienceLevel != null
        ? { experienceLevel: dto.experienceLevel }
        : {}),
      ...(dto.programmingLanguages != null
        ? { programmingLanguages: dto.programmingLanguages }
        : {}),
      ...(dto.dailyGoalMinutes != null
        ? { dailyGoalMinutes: dto.dailyGoalMinutes }
        : {}),
      ...(dto.preferredLanguage != null
        ? { preferredLanguage: dto.preferredLanguage }
        : {}),
      ...(dto.learningLanguage != null
        ? { learningLanguage: dto.learningLanguage }
        : {}),
      ...(dto.preferredTrack != null
        ? { preferredTrack: dto.preferredTrack }
        : {}),
      ...(dto.learningStyle != null
        ? { learningStyle: dto.learningStyle }
        : {}),
      ...(dto.preferredDifficulty != null
        ? { preferredDifficulty: dto.preferredDifficulty }
        : {}),
      ...(dto.onboardingStep != null
        ? { onboardingStep: dto.onboardingStep }
        : {}),
    };

    if (Object.keys(data).length === 0) {
      return this.getState(userId);
    }

    const profile = await this.prisma.profile.update({
      where: { userId },
      data,
      select: ONBOARDING_SELECT,
    });

    return {
      profile,
      nextStep: profile.onboardingStep,
      completed: profile.onboardingComplete,
    };
  }

  async complete(
    userId: string,
    dto: CompleteOnboardingDto,
  ) {
    await this.saveProgress(userId, {
      ...dto,
      onboardingStep: 4,
    });

    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: ONBOARDING_SELECT,
    });

    if (!profile) {
      throw new NotFoundException("User profile not found.");
    }

    const missing: string[] = [];

    if (!profile.goal) missing.push("goal");
    if (!profile.target) missing.push("target");
    if (!profile.experienceLevel) {
      missing.push("experienceLevel");
    }

    if (profile.programmingLanguages.length === 0) {
      missing.push("programmingLanguages");
    }

    if (!profile.preferredTrack) {
      missing.push("preferredTrack");
    }

    if (!profile.learningStyle) {
      missing.push("learningStyle");
    }

    if (!profile.preferredDifficulty) {
      missing.push("preferredDifficulty");
    }

    if (!profile.dailyGoalMinutes) {
      missing.push("dailyGoalMinutes");
    }

    if (!profile.preferredLanguage) {
      missing.push("preferredLanguage");
    }

    if (!profile.learningLanguage) {
      missing.push("learningLanguage");
    }

    if (missing.length > 0) {
      throw new BadRequestException({
        code: "ONBOARDING_INCOMPLETE",
        message: "Complete all required onboarding preferences.",
        details: missing,
      });
    }

    const updated = await this.prisma.profile.update({
      where: { userId },
      data: {
        onboardingComplete: true,
        onboardingStep: 4,
      },
      select: ONBOARDING_SELECT,
    });

    return {
      message: "Your learning preferences have been saved.",
      profile: updated,
      completed: true,
    };
  }

  private async ensureProfile(userId: string) {
    const existing = await this.prisma.profile.findUnique({
      where: { userId },
      select: ONBOARDING_SELECT,
    });

    if (existing) {
      return existing;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException("User account not found.");
    }

    return this.prisma.profile.create({
      data: {
        user: { connect: { id: userId } },
      },
      select: ONBOARDING_SELECT,
    });
  }
}