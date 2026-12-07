"use client";

import { useEffect, useState } from "react";
import {
  createAdminCompany,
  createAdminCompanyQuestion,
  listAdminCompanyQuestions,
  listCompanies,
  publishAdminCompanyQuestion,
  verifyAdminCompanyQuestion,
  type CompanyQuestionItem,
  type CompanySummary,
} from "../../../lib/company-bank-api";

export default function AdminCompanyBankPage() {
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [questions, setQuestions] = useState<CompanyQuestionItem[]>([]);
  const [compSlug, setCompSlug] = useState("");
  const [compName, setCompName] = useState("");
  const [compDesc, setCompDesc] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [jobRole, setJobRole] = useState("Software Engineer");
  const [roundType, setRoundType] = useState("Technical Coding");
  const [category, setCategory] = useState("DSA_ALGORITHMS");
  const [title, setTitle] = useState("");
  const [statement, setStatement] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [attribution, setAttribution] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const [cList, qList] = await Promise.all([listCompanies(), listAdminCompanyQuestions()]);
    setCompanies(cList);
    setQuestions(qList.items);
    if (!companyId && cList[0]) setCompanyId(cList[0].id);
  }

  useEffect(() => {
    refresh().catch((err) => setError(err instanceof Error ? err.message : "Failed to load admin company bank."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createAdminCompany({ slug: compSlug, name: compName, description: compDesc });
      setCompSlug("");
      setCompName("");
      setCompDesc("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create company.");
    }
  }

  async function handleCreateQuestion(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createAdminCompanyQuestion({
        companyId,
        jobRole,
        roundType,
        category,
        title,
        questionStatement: statement,
        sourceUrl: sourceUrl || undefined,
        attribution: attribution || undefined,
      });
      setTitle("");
      setStatement("");
      setSourceUrl("");
      setAttribution("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create question.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          Admin Company-Wise Interview Bank
        </h1>
        <p className="text-xs text-muted">
          Manage companies, add/import attributed interview questions, and run verification before publication.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateCompany}
          className="space-y-3 rounded-2xl border border-border bg-surface-solid p-5"
        >
          <h2 className="text-sm font-bold text-foreground">Add Company to Directory</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={compSlug}
              onChange={(e) => setCompSlug(e.target.value)}
              placeholder="slug (e.g. stripe)"
              required
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
            <input
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="Company Name"
              required
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
          </div>
          <textarea
            rows={2}
            value={compDesc}
            onChange={(e) => setCompDesc(e.target.value)}
            placeholder="Interview pattern summary"
            required
            className="w-full rounded-lg border border-border bg-background p-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
          >
            Add Company
          </button>
        </form>

        <form
          onSubmit={handleCreateQuestion}
          className="space-y-3 rounded-2xl border border-border bg-surface-solid p-5"
        >
          <h2 className="text-sm font-bold text-foreground">Add Company Question (Draft)</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="DSA_ALGORITHMS">DSA_ALGORITHMS</option>
              <option value="DEBUGGING">DEBUGGING</option>
              <option value="SYSTEM_DESIGN">SYSTEM_DESIGN</option>
              <option value="LOW_LEVEL_DESIGN">LOW_LEVEL_DESIGN</option>
              <option value="CODE_REVIEW">CODE_REVIEW</option>
              <option value="CYBERSECURITY">CYBERSECURITY</option>
              <option value="BEHAVIORAL_HR">BEHAVIORAL_HR</option>
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              placeholder="Job Role"
              required
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
            <input
              value={roundType}
              onChange={(e) => setRoundType(e.target.value)}
              placeholder="Round Type"
              required
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Question Title"
            required
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={statement}
            onChange={(e) => setStatement(e.target.value)}
            placeholder="Question Statement"
            required
            className="w-full rounded-lg border border-border bg-background p-2 text-xs"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Optional HTTPS Source URL"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
            <input
              value={attribution}
              onChange={(e) => setAttribution(e.target.value)}
              placeholder="Source Attribution"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
          >
            Create Draft Question
          </button>
        </form>
      </div>

      <section className="rounded-2xl border border-border bg-surface-solid p-5">
        <h2 className="text-sm font-bold text-foreground">
          Verification &amp; Publication Queue ({questions.length})
        </h2>
        <div className="mt-3 space-y-2">
          {questions.map((q) => (
            <div
              key={q.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-foreground">
                  [{q.company.name}] {q.title}
                </div>
                <div className="text-muted">
                  {q.category} · Status: <strong>{q.verificationStatus}</strong> · Published:{" "}
                  <strong>{q.isPublished ? "Yes" : "No"}</strong>
                </div>
              </div>
              <div className="flex gap-2">
                {q.verificationStatus !== "ADMIN_REVIEWED" && (
                  <button
                    type="button"
                    onClick={() =>
                      void verifyAdminCompanyQuestion(q.id, "ADMIN_REVIEWED").then(refresh)
                    }
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1 font-semibold"
                  >
                    Mark Admin Reviewed
                  </button>
                )}
                {!q.isPublished && q.verificationStatus !== "UNVERIFIED" && (
                  <button
                    type="button"
                    onClick={() => void publishAdminCompanyQuestion(q.id).then(refresh)}
                    className="rounded-lg bg-accent px-3 py-1 font-semibold text-accent-foreground"
                  >
                    Publish
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
