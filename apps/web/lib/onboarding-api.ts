import { authRequest } from "./auth-api";

export type OnboardingGoal =
  | "placement"
  | "internship"
  | "coding-interviews"
  | "competitive-programming"
  | "university-exams"
  | "project-building";

export type OnboardingTarget =
  | "job-ready"
  | "solve-100-problems"
  | "contest-rating"
  | "portfolio-projects"
  | "exam-readiness";

export type ExperienceLevel =
  | "beginner"
  | "intermediate"
  | "advanced";

export type ProgrammingLanguage =
  | "cpp"
  | "python"
  | "javascript"
  | "java";

export type LearningTrack =
  | "dsa"
  | "competitive-programming"
  | "web-development"
  | "system-design"
  | "placement-prep";

export type LearningStyle =
  | "guided"
  | "practice-first"
  | "balanced";

export type ProductDifficulty =
  | "Rookie"
  | "Core"
  | "Elite"
  | "Apex"
  | "Quantum"
  | "Mindbend";

export type OnboardingPreferences = {
  goal: OnboardingGoal | "";
  target: OnboardingTarget | "";
  experienceLevel: ExperienceLevel | "";
  programmingLanguages: ProgrammingLanguage[];
  dailyGoalMinutes: number;
  preferredLanguage: "en" | "hi" | "hinglish";
  learningLanguage: "en" | "hi" | "hinglish";
  preferredTrack: LearningTrack | "";
  learningStyle: LearningStyle;
  preferredDifficulty: ProductDifficulty;
};

export type OnboardingProfile = OnboardingPreferences & {
  onboardingStep: number;
  onboardingComplete: boolean;
};

export type OnboardingState = {
  profile: OnboardingProfile;
  nextStep: number;
  completed: boolean;
};

export const defaultPreferences: OnboardingPreferences = {
  goal: "",
  target: "",
  experienceLevel: "",
  programmingLanguages: [],
  dailyGoalMinutes: 30,
  preferredLanguage: "en",
  learningLanguage: "en",
  preferredTrack: "",
  learningStyle: "balanced",
  preferredDifficulty: "Core",
};

export async function getOnboardingState(): Promise<OnboardingState> {
  return authRequest<OnboardingState>("/onboarding", {
    method: "GET",
  });
}

export async function saveOnboardingProgress(
  preferences: OnboardingPreferences,
  onboardingStep: number,
): Promise<OnboardingState> {
  // Omit unset required choice fields during a partial save.
  const payload = Object.fromEntries(
    Object.entries({
      ...preferences,
      onboardingStep,
    }).filter(([, value]) => {
      if (value === "" || value === null || value === undefined) {
        return false;
      }

      if (Array.isArray(value) && value.length === 0) {
        return false;
      }

      return true;
    }),
  );

  return authRequest<OnboardingState>("/onboarding", {
    method: "PATCH",
    body: payload,
  });
}

export async function completeOnboarding(
  preferences: OnboardingPreferences,
): Promise<{
  message: string;
  profile: OnboardingProfile;
  completed: boolean;
}> {
  return authRequest("/onboarding/complete", {
    method: "POST",
    body: preferences,
  });
}