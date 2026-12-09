"use client";

import Link from "next/link";
import {
  useEffect,
  
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import { ProtectedRoute } from "../../components/auth/protected-route";
import { Button } from "../../components/ui/button";
import { Icon } from "../../components/ui/icons";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "../../components/ui/primitives";

import {
  completeOnboarding,
  defaultPreferences,
  getOnboardingState,
  saveOnboardingProgress,
  type OnboardingPreferences,
  type OnboardingState,
  type ProgrammingLanguage,
} from "../../lib/onboarding-api";

const STEPS = [
  {
    title: "Set your goal",
    description: "What would you like SkillDrillCode to help you achieve?",
  },
  {
    title: "Your experience",
    description: "Tell us what you already know so the starting point fits you.",
  },
  {
    title: "Build your routine",
    description: "Choose your daily time and preferred languages.",
  },
  {
    title: "Choose a learning track",
    description: "Pick a learning style and the track that matters most.",
  },
  {
    title: "Review preferences",
    description: "Choose a starting difficulty and finish your profile.",
  },
] as const;

const GOALS = [
  ["placement", "Placement preparation"],
  ["internship", "Internship readiness"],
  ["coding-interviews", "Coding interviews"],
  ["competitive-programming", "Competitive programming"],
  ["university-exams", "University exams"],
  ["project-building", "Build projects"],
] as const;

const TARGETS = [
  ["job-ready", "Become job-ready"],
  ["solve-100-problems", "Solve 100 coding problems"],
  ["contest-rating", "Improve contest rating"],
  ["portfolio-projects", "Build a project portfolio"],
  ["exam-readiness", "Prepare for university exams"],
] as const;

const LANGUAGES: {
  value: ProgrammingLanguage;
  label: string;
}[] = [
  { value: "cpp", label: "C++" },
  { value: "python", label: "Python" },
  { value: "javascript", label: "JavaScript" },
  { value: "java", label: "Java" },
];

const TRACKS = [
  ["dsa", "Data Structures & Algorithms"],
  ["competitive-programming", "Competitive programming"],
  ["web-development", "Web development"],
  ["system-design", "System design"],
  ["placement-prep", "Placement preparation"],
] as const;

const DIFFICULTIES = [
  ["Rookie", "Basic foundations"],
  ["Core", "Easy problems"],
  ["Elite", "Medium challenges"],
  ["Apex", "Hard challenges"],
  ["Quantum", "Complex problems"],
  ["Mindbend", "Unique problem-solving"],
] as const;

function ChoiceButton({
  selected,
  onClick,
  children,
  description,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  description?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={[
        "flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        selected
          ? "border-accent bg-accent-soft text-foreground"
          : "border-border bg-surface-solid hover:border-border-strong hover:bg-surface-muted/70",
      ].join(" ")}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium">{children}</span>
        {description && (
          <span className="mt-1 block text-xs leading-5 text-muted">
            {description}
          </span>
        )}
      </span>

      <span
        className={[
          "grid size-5 shrink-0 place-items-center rounded-full border",
          selected
            ? "border-accent bg-accent text-accent-foreground"
            : "border-border-strong",
        ].join(" ")}
        aria-hidden="true"
      >
        {selected && <Icon name="check" size={13} />}
      </span>
    </button>
  );
}

function SelectionGrid({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {children}
    </div>
  );
}

function OnboardingContent() {
  const router = useRouter();

  const [preferences, setPreferences] =
    useState<OnboardingPreferences>(defaultPreferences);

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const progressPercent = ((step + 1) / STEPS.length) * 100;

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      try {
        const state = await getOnboardingState();

        if (cancelled) return;

        setPreferences(fromServer(state));
        setStep(
          Math.max(0, Math.min(4, state.nextStep)),
        );
        setCompleted(state.completed);
        if (state.completed) {
  router.replace("/home");
  router.refresh();
}
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load your saved preferences.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void restore();

    return () => {
      cancelled = true;
    };
  }, []);

  function update<K extends keyof OnboardingPreferences>(
    key: K,
    value: OnboardingPreferences[K],
  ) {
    setPreferences((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function toggleLanguage(language: ProgrammingLanguage) {
    setPreferences((current) => {
      const selected = current.programmingLanguages.includes(language);

      return {
        ...current,
        programmingLanguages: selected
          ? current.programmingLanguages.filter(
              (item) => item !== language,
            )
          : [...current.programmingLanguages, language],
      };
    });
  }

  function validateStep(): string | null {
    if (step === 0) {
      if (!preferences.goal) {
        return "Choose your primary goal.";
      }

      if (!preferences.target) {
        return "Choose the outcome you want to work toward.";
      }
    }

    if (step === 1) {
      if (!preferences.experienceLevel) {
        return "Choose your current experience level.";
      }

      if (preferences.programmingLanguages.length === 0) {
        return "Choose at least one programming language.";
      }

      if (preferences.programmingLanguages.length > 4) {
        return "Choose up to four programming languages.";
      }
    }

    if (step === 3 && !preferences.preferredTrack) {
      return "Choose your primary learning track.";
    }

    return null;
  }

  async function saveAndContinue() {
    const message = validateStep();

    if (message) {
      setError(message);
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const nextStep = Math.min(step + 1, 4);

      const state = await saveOnboardingProgress(
        preferences,
        nextStep,
      );

      setPreferences(fromServer(state));
      setStep(nextStep);
      setNotice("Progress saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save your progress.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function finish() {
    const message = validateStep();

    if (message) {
      setError(message);
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await completeOnboarding(preferences);
      setCompleted(true);
      setNotice("Your learning profile is ready.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not complete onboarding.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="grid gap-5" role="status" aria-label="Loading onboarding">
        <Skeleton className="h-10 w-52" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (completed) {
    return (
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col items-center px-6 py-12 text-center sm:px-10">
          <span className="grid size-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Icon name="check" size={30} />
          </span>

          <Badge variant="success" className="mt-5">
            Setup complete
          </Badge>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Your learning journey starts here.
          </h1>

          <p className="mt-3 max-w-md text-sm leading-6 text-muted">
            Your preferences have been saved. We can use them to personalize
            future learning tracks and progress features.
          </p>

          <div className="mt-6 w-full max-w-sm rounded-xl border border-border bg-surface-muted/50 p-4 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Your primary track
            </p>
            <p className="mt-1 font-semibold">
              {labelFor(TRACKS, preferences.preferredTrack) || "Not selected"}
            </p>
            <p className="mt-3 text-xs text-muted">Daily goal</p>
            <p className="font-medium">{preferences.dailyGoalMinutes} minutes</p>
          </div>

          <Button
            className="mt-6"
            onClick={() => {
              router.replace("/home");
              router.refresh();
            }}
          >
            Continue to workspace
            <Icon name="arrow-right" size={16} />
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
            <Icon name="code" size={21} />
          </span>
          <span className="text-lg font-bold tracking-tight">
            SkillDrillCode
          </span>
        </Link>

        <Badge variant="outline">Personal setup</Badge>
      </header>

      <Card className="overflow-hidden">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between gap-3">
            <Badge variant="info">
              STEP {step + 1} OF {STEPS.length}
            </Badge>
            <span className="text-xs text-muted">
              {Math.round(progressPercent)}% setup
            </span>
          </div>

          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            aria-label="Onboarding progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPercent)}
          >
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <CardTitle className="mt-4 text-xl sm:text-2xl">
            {STEPS[step].title}
          </CardTitle>

          <p className="text-sm leading-6 text-muted">
            {STEPS[step].description}
          </p>
        </CardHeader>

        <CardContent>
          <div className="space-y-6">
            {step === 0 && (
              <>
                <section>
                  <h2 className="mb-3 text-sm font-semibold">
                    What is your main goal?
                  </h2>

                  <SelectionGrid>
                    {GOALS.map(([value, label]) => (
                      <ChoiceButton
                        key={value}
                        selected={preferences.goal === value}
                        onClick={() =>
                          update(
                            "goal",
                            value as OnboardingPreferences["goal"],
                          )
                        }
                      >
                        {label}
                      </ChoiceButton>
                    ))}
                  </SelectionGrid>
                </section>

                <section>
                  <h2 className="mb-3 text-sm font-semibold">
                    What outcome are you targeting?
                  </h2>

                  <SelectionGrid>
                    {TARGETS.map(([value, label]) => (
                      <ChoiceButton
                        key={value}
                        selected={preferences.target === value}
                        onClick={() =>
                          update(
                            "target",
                            value as OnboardingPreferences["target"],
                          )
                        }
                      >
                        {label}
                      </ChoiceButton>
                    ))}
                  </SelectionGrid>
                </section>
              </>
            )}

            {step === 1 && (
              <>
                <section>
                  <h2 className="mb-3 text-sm font-semibold">
                    How would you describe your experience?
                  </h2>

                  <SelectionGrid>
                    {[
                      ["beginner", "Beginner", "Starting with the basics"],
                      ["intermediate", "Intermediate", "Know fundamentals and practice"],
                      ["advanced", "Advanced", "Comfortable with complex topics"],
                    ].map(([value, label, description]) => (
                      <ChoiceButton
                        key={value}
                        selected={preferences.experienceLevel === value}
                        onClick={() =>
                          update(
                            "experienceLevel",
                            value as OnboardingPreferences["experienceLevel"],
                          )
                        }
                        description={description}
                      >
                        {label}
                      </ChoiceButton>
                    ))}
                  </SelectionGrid>
                </section>

                <section>
                  <h2 className="mb-1 text-sm font-semibold">
                    Which languages do you use?
                  </h2>
                  <p className="mb-3 text-xs text-muted">
                    Select one to four languages.
                  </p>

                  <SelectionGrid>
                    {LANGUAGES.map((language) => (
                      <ChoiceButton
                        key={language.value}
                        selected={preferences.programmingLanguages.includes(
                          language.value,
                        )}
                        onClick={() => toggleLanguage(language.value)}
                      >
                        {language.label}
                      </ChoiceButton>
                    ))}
                  </SelectionGrid>
                </section>
              </>
            )}

            {step === 2 && (
              <>
                <section>
                  <h2 className="mb-3 text-sm font-semibold">
                    Daily learning time
                  </h2>

                  <SelectionGrid>
                    {[15, 30, 45, 60, 90, 120].map((minutes) => (
                      <ChoiceButton
                        key={minutes}
                        selected={preferences.dailyGoalMinutes === minutes}
                        onClick={() => update("dailyGoalMinutes", minutes)}
                        description={
                          minutes < 60
                            ? `${minutes} minutes each day`
                            : `${minutes / 60} ${
                                minutes === 60 ? "hour" : "hours"
                              } each day`
                        }
                      >
                        {minutes} minutes
                      </ChoiceButton>
                    ))}
                  </SelectionGrid>
                </section>

                <section className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-2 text-sm font-medium">
                    Interface language
                    <select
                      value={preferences.preferredLanguage}
                      onChange={(event) =>
                        update(
                          "preferredLanguage",
                          event.target.value as OnboardingPreferences["preferredLanguage"],
                        )
                      }
                      className="min-h-11 rounded-xl border border-border bg-surface-solid px-3 text-sm"
                    >
                      <option value="en">English</option>
                      <option value="hi">Hindi</option>
                      <option value="hinglish">Hinglish</option>
                    </select>
                  </label>

                  <label className="grid gap-2 text-sm font-medium">
                    Learning language
                    <select
                      value={preferences.learningLanguage}
                      onChange={(event) =>
                        update(
                          "learningLanguage",
                          event.target.value as OnboardingPreferences["learningLanguage"],
                        )
                      }
                      className="min-h-11 rounded-xl border border-border bg-surface-solid px-3 text-sm"
                    >
                      <option value="en">English</option>
                      <option value="hi">Hindi</option>
                      <option value="hinglish">Hinglish</option>
                    </select>
                  </label>
                </section>
              </>
            )}

            {step === 3 && (
              <>
                <section>
                  <h2 className="mb-3 text-sm font-semibold">
                    Choose your primary track
                  </h2>

                  <div className="grid gap-3">
                    {TRACKS.map(([value, label]) => (
                      <ChoiceButton
                        key={value}
                        selected={preferences.preferredTrack === value}
                        onClick={() =>
                          update(
                            "preferredTrack",
                            value as OnboardingPreferences["preferredTrack"],
                          )
                        }
                      >
                        {label}
                      </ChoiceButton>
                    ))}
                  </div>
                </section>

                <section>
                  <h2 className="mb-3 text-sm font-semibold">
                    How do you prefer to learn?
                  </h2>

                  <SelectionGrid>
                    {[
                      ["guided", "Guided learning", "Concepts before practice"],
                      ["practice-first", "Practice first", "Learn by attempting problems"],
                      ["balanced", "Balanced", "Mix explanations and practice"],
                    ].map(([value, label, description]) => (
                      <ChoiceButton
                        key={value}
                        selected={preferences.learningStyle === value}
                        onClick={() =>
                          update(
                            "learningStyle",
                            value as OnboardingPreferences["learningStyle"],
                          )
                        }
                        description={description}
                      >
                        {label}
                      </ChoiceButton>
                    ))}
                  </SelectionGrid>
                </section>
              </>
            )}

            {step === 4 && (
              <>
                <section>
                  <h2 className="mb-3 text-sm font-semibold">
                    Choose your starting difficulty
                  </h2>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {DIFFICULTIES.map(([value, description]) => (
                      <ChoiceButton
                        key={value}
                        selected={preferences.preferredDifficulty === value}
                        onClick={() =>
                          update(
                            "preferredDifficulty",
                            value as OnboardingPreferences["preferredDifficulty"],
                          )
                        }
                        description={description}
                      >
                        {value}
                      </ChoiceButton>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-border bg-surface-muted/50 p-4">
                  <h2 className="text-sm font-semibold">
                    Review your preferences
                  </h2>

                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <Summary label="Goal" value={labelFor(GOALS, preferences.goal)} />
                    <Summary label="Target" value={labelFor(TARGETS, preferences.target)} />
                    <Summary
                      label="Experience"
                      value={preferences.experienceLevel || "Not selected"}
                    />
                    <Summary
                      label="Languages"
                      value={
                        preferences.programmingLanguages
                          .map(
                            (value) =>
                              LANGUAGES.find((lang) => lang.value === value)?.label ??
                              value,
                          )
                          .join(", ") || "Not selected"
                      }
                    />
                    <Summary
                      label="Daily target"
                      value={`${preferences.dailyGoalMinutes} minutes`}
                    />
                    <Summary
                      label="Learning track"
                      value={labelFor(TRACKS, preferences.preferredTrack)}
                    />
                    <Summary
                      label="Learning style"
                      value={preferences.learningStyle}
                    />
                    <Summary
                      label="Difficulty"
                      value={preferences.preferredDifficulty}
                    />
                  </dl>
                </section>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-800"
              >
                {error}
              </div>
            )}

            {notice && (
              <p role="status" className="text-sm text-success">
                {notice}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <Button
                variant="outline"
                disabled={saving || step === 0}
                onClick={() => {
                  setStep((current) => Math.max(0, current - 1));
                  setError("");
                  setNotice("");
                }}
              >
                <Icon name="arrow-left" size={16} />
                Back
              </Button>

              {step < STEPS.length - 1 ? (
                <Button
                  disabled={saving}
                  onClick={() => void saveAndContinue()}
                >
                  {saving ? "Saving..." : "Save & continue"}
                  <Icon name="arrow-right" size={16} />
                </Button>
              ) : (
                <Button
                  disabled={saving}
                  onClick={() => void finish()}
                >
                  {saving ? "Saving..." : "Complete setup"}
                  <Icon name="check" size={16} />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="text-center text-xs leading-5 text-muted">
        Your preferences are saved to your account. You can update them as
        your goals change.
      </p>
    </div>
  );
}

function Summary({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-medium capitalize">{value}</dd>
    </div>
  );
}

function labelFor(
  options: readonly (readonly [string, string])[],
  value: string,
): string {
  return options.find(([key]) => key === value)?.[1] ?? "Not selected";
}

function fromServer(state: OnboardingState): OnboardingPreferences {
  const p = state.profile;

  return {
    ...defaultPreferences,
    goal: p.goal ?? "",
    target: p.target ?? "",
    experienceLevel: p.experienceLevel ?? "",
    programmingLanguages: p.programmingLanguages ?? [],
    dailyGoalMinutes: p.dailyGoalMinutes ?? 30,
    preferredLanguage: p.preferredLanguage ?? "en",
    learningLanguage: p.learningLanguage ?? "en",
    preferredTrack: p.preferredTrack ?? "",
    learningStyle:
      p.learningStyle ?? defaultPreferences.learningStyle,
    preferredDifficulty:
      p.preferredDifficulty ?? defaultPreferences.preferredDifficulty,
  };
}

export default function OnboardingPage() {
  return (
    <ProtectedRoute>
      <OnboardingContent />
    </ProtectedRoute>
  );
}