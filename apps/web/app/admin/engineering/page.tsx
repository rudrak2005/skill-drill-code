"use client";

import { useEffect, useState } from "react";
import {
  createAdminEngineeringChallenge,
  importEngineeringRepo,
  listAdminEngineeringChallenges,
  publishAdminEngineeringChallenge,
  reviewAdminEngineeringChallenge,
  type EngineeringChallengeSummary,
} from "../../../lib/engineering-api";

export default function AdminEngineeringPage() {
  const [challenges, setChallenges] = useState<EngineeringChallengeSummary[]>([]);
  const [repoUrl, setRepoUrl] = useState("https://github.com/expressjs/express");
  const [commitSha, setCommitSha] = useState("");
  const [importResult, setImportResult] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("DEBUGGING");
  const [language, setLanguage] = useState("javascript");
  const [taskInstructions, setTaskInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await listAdminEngineeringChallenges();
    setChallenges(res.items);
  }

  useEffect(() => {
    refresh().catch((err) => setError(err instanceof Error ? err.message : "Failed to load admin challenges."));
  }, []);

  async function handleImportGitHub(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await importEngineeringRepo({
        sourceType: "GITHUB",
        sourceUrl: repoUrl,
        commitSha: commitSha || undefined,
      });
      setImportResult(JSON.stringify(res.metadataJson, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateChallenge(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createAdminEngineeringChallenge({
        slug,
        title,
        description,
        category,
        language,
        setupInstructions: "Open src/index.js and run public tests.",
        taskInstructions,
        baselineFiles: [{ path: "src/index.js", language, content: "// baseline\n" }],
        publicTests: [
          {
            id: "pub-1",
            name: "Baseline test",
            description: "Verify expected behavior",
            runner: "node-assert",
            testCode: "assert.equal(1, 1);",
          },
        ],
      });
      setSlug("");
      setTitle("");
      setDescription("");
      setTaskInstructions("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          Admin Engineering Lab — Challenge Builder & Repository Importer
        </h1>
        <p className="text-xs text-muted">
          Import GitHub / SWE-bench / BugsInPy repositories with commit pinning, create custom challenges, and approve before publishing.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleImportGitHub}
          className="space-y-3 rounded-2xl border border-border bg-surface-solid p-5"
        >
          <h2 className="text-sm font-bold text-foreground">GitHub Repository Importer (SSRF-Safe)</h2>
          <input
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/owner/repo"
            required
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
          />
          <input
            value={commitSha}
            onChange={(e) => setCommitSha(e.target.value)}
            placeholder="Optional pinned commit SHA"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
          >
            Inspect & Pin Repository
          </button>
          {importResult && (
            <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-background p-3 text-[11px] text-foreground">
              {importResult}
            </pre>
          )}
        </form>

        <form
          onSubmit={handleCreateChallenge}
          className="space-y-3 rounded-2xl border border-border bg-surface-solid p-5"
        >
          <h2 className="text-sm font-bold text-foreground">Create Draft Engineering Challenge</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="slug-name"
              required
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="DEBUGGING">DEBUGGING</option>
              <option value="SECURITY">SECURITY</option>
              <option value="PERFORMANCE">PERFORMANCE</option>
              <option value="REFACTORING">REFACTORING</option>
              <option value="TESTING">TESTING</option>
              <option value="CODE_UNDERSTANDING">CODE_UNDERSTANDING</option>
              <option value="ARCHITECTURE">ARCHITECTURE</option>
            </select>
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Challenge Title"
            required
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
          <input
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            placeholder="javascript / python"
            required
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short problem summary"
            required
            className="w-full rounded-lg border border-border bg-background p-2 text-xs"
          />
          <textarea
            rows={2}
            value={taskInstructions}
            onChange={(e) => setTaskInstructions(e.target.value)}
            placeholder="Detailed candidate requirements"
            required
            className="w-full rounded-lg border border-border bg-background p-2 text-xs"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
          >
            Create Draft Challenge
          </button>
        </form>
      </div>

      <section className="rounded-2xl border border-border bg-surface-solid p-5">
        <h2 className="text-sm font-bold text-foreground">
          Challenge Review & Publish Gate ({challenges.length})
        </h2>
        <div className="mt-3 space-y-2">
          {challenges.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-foreground">{c.title}</div>
                <div className="text-muted">
                  {c.slug} · {c.category} · Status: <strong>{c.status}</strong>
                </div>
              </div>
              <div className="flex gap-2">
                {c.status !== "APPROVED" && c.status !== "PUBLISHED" && (
                  <button
                    type="button"
                    onClick={() => void reviewAdminEngineeringChallenge(c.id, "APPROVE").then(refresh)}
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1 font-semibold"
                  >
                    Approve
                  </button>
                )}
                {c.status === "APPROVED" && (
                  <button
                    type="button"
                    onClick={() => void publishAdminEngineeringChallenge(c.id).then(refresh)}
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
