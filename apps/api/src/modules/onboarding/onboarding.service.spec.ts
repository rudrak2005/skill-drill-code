import { beforeEach, describe, expect, it, jest } from "@jest/globals";
const baseProfile = {
  goal: "placement",
  target: "job-ready",
  experienceLevel: "beginner",
  programmingLanguages: ["cpp"],
  dailyGoalMinutes: 30,
  preferredLanguage: "en",
  learningLanguage: "hinglish",
  preferredTrack: "dsa",
  learningStyle: "balanced",
  preferredDifficulty: "Core",
  onboardingStep: 1,
  onboardingComplete: false,
};

const mockPrisma = {
  profile: {
    findUnique:
      jest.fn<(...args: unknown[]) => Promise<typeof baseProfile | null>>(),
    create: jest.fn<(...args: unknown[]) => Promise<typeof baseProfile>>(),
    update: jest.fn<(...args: unknown[]) => Promise<typeof baseProfile>>(),
  },
  user: {
    findUnique:
      jest.fn<(...args: unknown[]) => Promise<{ id: string } | null>>(),
  },
};

jest.mock("@algoarenaai/database", () => ({
  getPrismaClient: () => mockPrisma,
}));

import { OnboardingService } from "./onboarding.service.js";
import type {
  CompleteOnboardingDto,
  UpdateOnboardingDto,
} from "./dto/onboarding.dto.js";

describe("OnboardingService", () => {
  let service: OnboardingService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OnboardingService();
  });

  it("restores the saved step for the authenticated user", async () => {
    mockPrisma.profile.findUnique.mockResolvedValue(baseProfile);

    const result = await service.getState("user-123");

    expect(mockPrisma.profile.findUnique).toHaveBeenCalledWith({
      where: { userId: "user-123" },
      select: expect.any(Object),
    });

    expect(result.nextStep).toBe(1);
    expect(result.completed).toBe(false);
    expect(result.profile.goal).toBe("placement");
  });

  it("persists partial progress against that user profile", async () => {
    mockPrisma.profile.findUnique.mockResolvedValue(baseProfile);
    mockPrisma.profile.update.mockResolvedValue({
      ...baseProfile,
      onboardingStep: 2,
      dailyGoalMinutes: 60,
    });

    const patch: UpdateOnboardingDto = {
      onboardingStep: 2,
      dailyGoalMinutes: 60,
    };

    const result = await service.saveProgress("user-123", patch);

    expect(mockPrisma.profile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-123" },
        data: expect.objectContaining({
          onboardingStep: 2,
          dailyGoalMinutes: 60,
        }),
      }),
    );

    expect(result.nextStep).toBe(2);
  });

  it("marks onboarding complete only after valid stored preferences exist", async () => {
    const completeProfile = {
      ...baseProfile,
      onboardingStep: 4,
    };

    mockPrisma.profile.findUnique
      .mockResolvedValueOnce(baseProfile)
      .mockResolvedValueOnce(completeProfile);

    mockPrisma.profile.update
      .mockResolvedValueOnce(completeProfile)
      .mockResolvedValueOnce({
        ...completeProfile,
        onboardingComplete: true,
      });

    const preferences: CompleteOnboardingDto = {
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

    const result = await service.complete("user-123", preferences);

    expect(result.completed).toBe(true);
    expect(result.profile.onboardingComplete).toBe(true);

    expect(mockPrisma.profile.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { userId: "user-123" },
        data: {
          onboardingComplete: true,
          onboardingStep: 4,
        },
      }),
    );
  });
});
