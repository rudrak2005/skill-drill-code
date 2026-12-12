"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  listPublishedGeneratedQuestions,
  type GeneratedQuestionCandidate,
} from "../../lib/question-generation-api";

export default function GeneratedQuestionsPage() {
  const [items, setItems] = useState<GeneratedQuestionCandidate[]>([]);
  const [subject, setSubject] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listPublishedGeneratedQuestions({
      subject: subject || undefined,
      difficulty: difficulty || undefined,
      limit: 24,
    })
      .then((res) => {
        if (!cancelled) setItems(res.items);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subject, difficulty]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="rounded-2xl border border-border bg-surface-solid p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded-full bg-accent-soft px-3 py-1 text-[11px] font-bold text-accent">
              SkillDrillCode Original Variants
            </span>
            <h1 className="mt-2 text-2xl font-bold text-foreground">
              Autonomous Practice Question Bank
            </h1>
            <p className="mt-1 text-xs text-muted">
              Original practice variants inspired by recent interview patterns—clearly distinguished from candidate-reported interview experiences.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="">All Subjects</option>
              <option value="DSA">DSA</option>
              <option value="SQL">SQL</option>
              <option value="OOPS">OOPs</option>
              <option value="DBMS">DBMS</option>
              <option value="SYSTEM_DESIGN">System Design</option>
              <option value="ENGINEERING_LAB">Engineering Lab</option>
            </select>
            <select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="">All Difficulties</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="rounded-2xl border border-border bg-surface-solid p-6 text-xs text-muted">
          Loading published original questions...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface-solid p-6 text-xs text-muted">
          No published AI-generated variants yet. Admins can generate and publish candidates from{" "}
          <Link href="/admin/question-generation" className="font-semibold text-accent underline">
            AI Generation Control Center
          </Link>
          .
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((q) => (
            <article
              key={q.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface-solid p-5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                  <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent">
                    SkillDrillCode Original Variant
                  </span>
                  <span className="rounded-md border border-border px-2 py-0.5 text-foreground">
                    {q.primarySubject}
                  </span>
                  <span className="rounded-md border border-border px-2 py-0.5 text-muted">
                    {q.finalDifficulty}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold text-foreground">{q.title}</h2>
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted">
                  {q.statement}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted">
                <span>
                  {q.expectedTimeComplexity ? `Time: ${q.expectedTimeComplexity}` : q.variantType}
                </span>
                <span>
                  {q.publishedAt ? new Date(q.publishedAt).toLocaleDateString() : "New"}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
