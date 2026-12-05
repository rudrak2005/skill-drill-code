"use client";

import { useState } from "react";

type PlanningKey =
  | "restatement"
  | "bruteForce"
  | "improvement"
  | "optimalApproach"
  | "pattern"
  | "timeComplexity"
  | "spaceComplexity"
  | "edgeCases";

type PlanningAnswers = Record<PlanningKey, string>;

const PLANNING_FIELDS: Array<{
  key: PlanningKey;
  label: string;
  guidance: string;
  placeholder: string;
  rows: number;
}> = [
  {
    key: "restatement",
    label: "1. Restate the problem",
    guidance: "What are the inputs, and exactly what output is required?",
    placeholder: "In my own words, the task is...",
    rows: 3,
  },
  {
    key: "bruteForce",
    label: "2. Brute-force approach",
    guidance: "Describe the simplest correct idea before optimizing it.",
    placeholder: "A straightforward solution would...",
    rows: 3,
  },
  {
    key: "improvement",
    label: "3. Bottleneck / possible improvement",
    guidance: "What is expensive in the first approach? What information can be reused?",
    placeholder: "The main bottleneck is... I can improve it by...",
    rows: 3,
  },
  {
    key: "optimalApproach",
    label: "4. Optimal approach / pseudocode",
    guidance: "Write the steps in order without worrying about syntax yet.",
    placeholder: "1. First...\n2. Then...\n3. Finally...",
    rows: 4,
  },
  {
    key: "pattern",
    label: "5. Pattern / data structure",
    guidance: "Name the likely DSA pattern and explain why it fits.",
    placeholder: "For example: hash map, two pointers, sliding window...",
    rows: 2,
  },
  {
    key: "timeComplexity",
    label: "6. Time complexity",
    guidance: "State Big-O and briefly justify it.",
    placeholder: "O(...), because...",
    rows: 2,
  },
  {
    key: "spaceComplexity",
    label: "7. Space complexity",
    guidance: "Include extra data structures and their maximum size.",
    placeholder: "O(...), because...",
    rows: 2,
  },
  {
    key: "edgeCases",
    label: "8. Edge cases",
    guidance: "List boundary, duplicate, empty/small input, and constraint-specific cases.",
    placeholder: "- Minimum input\n- Duplicates / equal values\n- Boundary constraints...",
    rows: 3,
  },
];

function emptyAnswers(): PlanningAnswers {
  return {
    restatement: "",
    bruteForce: "",
    improvement: "",
    optimalApproach: "",
    pattern: "",
    timeComplexity: "",
    spaceComplexity: "",
    edgeCases: "",
  };
}

export function ThinkBeforeCode({ problemSlug }: { problemSlug: string }) {
  const [answers, setAnswers] = useState<PlanningAnswers>(emptyAnswers);
  const [message, setMessage] = useState("");

  const startedCount = PLANNING_FIELDS.filter(({ key }) =>
    answers[key].trim(),
  ).length;

  function updateAnswer(key: PlanningKey, value: string) {
    setAnswers((current) => ({ ...current, [key]: value }));
    setMessage("");
  }

  async function copyPlan() {
    const planText = [
      `Think Before Code — ${problemSlug}`,
      ...PLANNING_FIELDS.map(
        ({ key, label }) => `${label}\n${answers[key].trim() || "(not filled in)"}`,
      ),
    ].join("\n\n");

    try {
      await navigator.clipboard.writeText(planText);
      setMessage("Planning notes copied.");
    } catch {
      setMessage("Clipboard unavailable. Select and copy your notes manually.");
    }
  }

  function clearPlan() {
    setAnswers(emptyAnswers());
    setMessage("Planning notes cleared.");
  }

  return (
    <section
      aria-labelledby="think-before-code-heading"
      className="overflow-hidden rounded-2xl border border-border bg-surface"
    >
      <div className="flex flex-col gap-3 border-b border-border bg-surface-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Plan before you code
          </p>
          <h2
            id="think-before-code-heading"
            className="mt-1 text-lg font-semibold"
          >
            Think Before Code
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-muted">
            Make your reasoning explicit before you start typing a solution.
          </p>
        </div>
        <span
          className="inline-flex w-fit shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold tabular-nums"
          aria-live="polite"
        >
          {startedCount} of {PLANNING_FIELDS.length} sections started
        </span>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        {PLANNING_FIELDS.map((field) => {
          const inputId = `think-${problemSlug}-${field.key}`;
          const guidanceId = `${inputId}-guidance`;

          return (
            <div key={field.key} className="min-w-0">
              <label
                htmlFor={inputId}
                className="block text-sm font-semibold text-foreground"
              >
                {field.label}
              </label>
              <p id={guidanceId} className="mt-1 text-xs leading-5 text-muted">
                {field.guidance}
              </p>
              <textarea
                id={inputId}
                value={answers[field.key]}
                onChange={(event) => updateAnswer(field.key, event.target.value)}
                rows={field.rows}
                maxLength={5_000}
                spellCheck
                aria-describedby={guidanceId}
                placeholder={field.placeholder}
                className="mt-2 block w-full resize-y rounded-xl border border-border bg-background p-3 text-sm leading-6 text-foreground outline-none placeholder:text-muted/70 focus-visible:ring-2 focus-visible:ring-accent"
              />
              <p className="mt-1 text-right text-[11px] text-muted">
                {answers[field.key].length}/5000
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-surface-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="max-w-xl text-xs leading-5 text-muted">
          These notes stay in this page&apos;s memory. They are not sent to the server or saved after a refresh, and they do not block the coding workspace.
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copyPlan()}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Copy plan
          </button>
          <button
            type="button"
            onClick={clearPlan}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Clear notes
          </button>
        </div>
      </div>

      {message && (
        <p role="status" className="border-t border-border px-5 py-2 text-xs text-muted">
          {message}
        </p>
      )}
    </section>
  );
}
