"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  listSystemDesignTopics,
  listUserSystemDesigns,
  saveUserSystemDesign,
} from "../../../lib/engineering-api";

type StepId = "requirements" | "api-schema" | "architecture" | "scale" | "security";

const STEPS: Array<{ id: StepId; number: string; title: string; hint: string }> = [
  {
    id: "requirements",
    number: "01",
    title: "Requirements",
    hint: "Define core features and scale/latency targets.",
  },
  {
    id: "api-schema",
    number: "02",
    title: "API & Schema",
    hint: "Sketch endpoints and primary database tables.",
  },
  {
    id: "architecture",
    number: "03",
    title: "Components & Flow",
    hint: "List building blocks and request/data flow.",
  },
  {
    id: "scale",
    number: "04",
    title: "Scale & Reliability",
    hint: "Explain sharding, caching, and failure recovery.",
  },
  {
    id: "security",
    number: "05",
    title: "Security & Trade-offs",
    hint: "Cover abuse protection and key design trade-offs.",
  },
];

const TOPIC_TEMPLATES: Record<
  string,
  {
    functionalReqs: string;
    nonFunctionalReqs: string;
    apiContracts: string;
    schemaDesign: string;
    components: string;
    dataFlow: string;
    scalingStrategy: string;
    failureHandling: string;
    securityNotes: string;
    tradeoffs: string;
  }
> = {
  "url-shortener": {
    functionalReqs: "Shorten long URLs into 6-char codes\nRedirect short code to original URL",
    nonFunctionalReqs: "99.99% availability\n< 30ms P99 redirect latency",
    apiContracts: "POST /api/v1/urls -> 201 { shortCode }\nGET /:code -> 302 Location",
    schemaDesign: "urls(code PK, target_url, owner_id, created_at, expires_at)",
    components: "CDN / Edge\nAPI Gateway\nRedis Cache\nPostgreSQL Shards",
    dataFlow: "Read: Client -> Edge/API -> Redis hit -> 302 Redirect (fallback DB)",
    scalingStrategy: "Consistent hashing across Redis & DB shards by shortCode prefix.",
    failureHandling: "Circuit breaker on cache stampede + multi-AZ read replicas.",
    securityNotes: "Allow only http/https schemes, per-IP rate limiting, blocklist check.",
    tradeoffs: "Monotonic base62 allocator avoids random-hash collision retries.",
  },
  "rate-limiter": {
    functionalReqs: "Limit requests per user/IP/API key\nReturn 429 with Retry-After header",
    nonFunctionalReqs: "< 5ms overhead per request\nDistributed consistency across gateways",
    apiContracts: "Middleware check(key, limit, windowMs) -> { allowed, remaining, resetAt }",
    schemaDesign: "Redis sorted set / sliding-window counter per rate-limit key",
    components: "API Gateway\nRedis Cluster (Lua atomic scripts)\nConfig Store",
    dataFlow: "Request -> Gateway -> Redis atomic Lua check -> Allow or 429",
    scalingStrategy: "Shard Redis keys by tenant/IP hash across cluster nodes.",
    failureHandling: "Fail-open with local in-memory token bucket if Redis times out.",
    securityNotes: "Prevent X-Forwarded-For spoofing; enforce trusted proxy hops.",
    tradeoffs: "Sliding window log is exact vs token bucket uses less memory.",
  },
};

export default function EngineeringSystemDesignLabPage() {
  const [topics, setTopics] = useState<Array<{ slug: string; title: string; summary: string }>>([]);
  const [designs, setDesigns] = useState<
    Array<{
      id: string;
      topicSlug: string;
      title: string;
      totalScore: number;
      rubricScoreJson: Record<string, number>;
      updatedAt: string;
    }>
  >([]);
  const [topicSlug, setTopicSlug] = useState("url-shortener");
  const [activeStep, setActiveStep] = useState<StepId>("requirements");
  const [title, setTitle] = useState("URL Shortener Architecture");
  const [functionalReqs, setFunctionalReqs] = useState(TOPIC_TEMPLATES["url-shortener"].functionalReqs);
  const [nonFunctionalReqs, setNonFunctionalReqs] = useState(TOPIC_TEMPLATES["url-shortener"].nonFunctionalReqs);
  const [apiContracts, setApiContracts] = useState(TOPIC_TEMPLATES["url-shortener"].apiContracts);
  const [schemaDesign, setSchemaDesign] = useState(TOPIC_TEMPLATES["url-shortener"].schemaDesign);
  const [components, setComponents] = useState(TOPIC_TEMPLATES["url-shortener"].components);
  const [dataFlow, setDataFlow] = useState(TOPIC_TEMPLATES["url-shortener"].dataFlow);
  const [scalingStrategy, setScalingStrategy] = useState(TOPIC_TEMPLATES["url-shortener"].scalingStrategy);
  const [failureHandling, setFailureHandling] = useState(TOPIC_TEMPLATES["url-shortener"].failureHandling);
  const [securityNotes, setSecurityNotes] = useState(TOPIC_TEMPLATES["url-shortener"].securityNotes);
  const [tradeoffs, setTradeoffs] = useState(TOPIC_TEMPLATES["url-shortener"].tradeoffs);
  const [saving, setSaving] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listSystemDesignTopics()
      .then((t) => setTopics(t))
      .catch(() => undefined);
    listUserSystemDesigns()
      .then((d) => setDesigns(d))
      .catch(() => undefined);
  }, []);

  const selectedTopic = useMemo(
    () => topics.find((t) => t.slug === topicSlug),
    [topics, topicSlug],
  );

  const stepCompletion = useMemo(() => {
    return {
      requirements: Boolean(functionalReqs.trim() && nonFunctionalReqs.trim()),
      "api-schema": Boolean(apiContracts.trim() && schemaDesign.trim()),
      architecture: Boolean(components.trim() && dataFlow.trim()),
      scale: Boolean(scalingStrategy.trim() && failureHandling.trim()),
      security: Boolean(securityNotes.trim() && tradeoffs.trim()),
    };
  }, [
    functionalReqs,
    nonFunctionalReqs,
    apiContracts,
    schemaDesign,
    components,
    dataFlow,
    scalingStrategy,
    failureHandling,
    securityNotes,
    tradeoffs,
  ]);

  const completedCount = Object.values(stepCompletion).filter(Boolean).length;
  const activeStepIndex = STEPS.findIndex((s) => s.id === activeStep);

  function handleSelectTopic(slug: string, topicTitle: string) {
    setTopicSlug(slug);
    setTitle(`${topicTitle} Architecture`);
    setResultMsg(null);
    const tpl = TOPIC_TEMPLATES[slug];
    if (tpl) {
      setFunctionalReqs(tpl.functionalReqs);
      setNonFunctionalReqs(tpl.nonFunctionalReqs);
      setApiContracts(tpl.apiContracts);
      setSchemaDesign(tpl.schemaDesign);
      setComponents(tpl.components);
      setDataFlow(tpl.dataFlow);
      setScalingStrategy(tpl.scalingStrategy);
      setFailureHandling(tpl.failureHandling);
      setSecurityNotes(tpl.securityNotes);
      setTradeoffs(tpl.tradeoffs);
    } else {
      setFunctionalReqs("");
      setNonFunctionalReqs("");
      setApiContracts("");
      setSchemaDesign("");
      setComponents("");
      setDataFlow("");
      setScalingStrategy("");
      setFailureHandling("");
      setSecurityNotes("");
      setTradeoffs("");
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setResultMsg(null);
    try {
      const splitLines = (s: string) =>
        s
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean);
      const res = await saveUserSystemDesign({
        topicSlug,
        title,
        functionalReqs: splitLines(functionalReqs),
        nonFunctionalReqs: splitLines(nonFunctionalReqs),
        apiContracts: splitLines(apiContracts),
        schemaDesign: splitLines(schemaDesign),
        components: splitLines(components),
        dataFlow: splitLines(dataFlow),
        scalingStrategy,
        failureHandling,
        securityNotes,
        tradeoffs,
      });
      setResultMsg(`Saved & evaluated: ${res.totalScore}/100`);
      const updated = await listUserSystemDesigns();
      setDesigns(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to save your architecture design.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-solid p-5">
        <div>
          <Link href="/engineering-lab" className="text-xs font-semibold text-accent hover:underline">
            ← Back to Engineering Lab
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-foreground">System Design Lab</h1>
          <p className="mt-0.5 text-sm text-muted">
            {selectedTopic?.summary ??
              "Pick a real-world system and walk through 5 simple architecture steps."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-border bg-surface-muted px-3.5 py-2 text-right">
            <div className="text-[11px] text-muted">Step Progress</div>
            <div className="text-sm font-bold text-foreground">{completedCount} / 5 Ready</div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Evaluating..." : "Save & Evaluate"}
          </button>
        </div>
      </div>

      {/* Topic Selector */}
      <div className="flex flex-wrap gap-2">
        {topics.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => handleSelectTopic(t.slug, t.title)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              topicSlug === t.slug
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-solid text-muted hover:border-accent hover:text-foreground"
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}
      {resultMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {resultMsg}
        </div>
      )}

      {/* Guided 5-Step Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Stepper Sidebar */}
        <aside className="space-y-2 lg:col-span-4">
          <div className="rounded-2xl border border-border bg-surface-solid p-4">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">
              Design Title
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
            />

            <div className="mt-4 space-y-1.5">
              {STEPS.map((step) => {
                const isActive = step.id === activeStep;
                const isDone = stepCompletion[step.id];
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStep(step.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                      isActive
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-transparent bg-surface-muted/60 text-foreground hover:border-border"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">
                        {step.number}. {step.title}
                      </div>
                      <div className="text-[11px] text-muted">{step.hint}</div>
                    </div>
                    <span
                      className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isDone
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : "bg-surface-solid text-muted"
                      }`}
                    >
                      {isDone ? "Done" : "20 pts"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Active Step Editor */}
        <section className="flex flex-col justify-between rounded-2xl border border-border bg-surface-solid p-5 lg:col-span-8">
          <div className="space-y-4">
            <div className="border-b border-border pb-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-accent">
                Step {STEPS[activeStepIndex].number} of 05
              </div>
              <h2 className="mt-0.5 text-lg font-bold text-foreground">
                {STEPS[activeStepIndex].title}
              </h2>
              <p className="text-xs text-muted">{STEPS[activeStepIndex].hint}</p>
            </div>

            {activeStep === "requirements" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Functional Requirements (1 per line)
                  </label>
                  <textarea
                    rows={7}
                    value={functionalReqs}
                    onChange={(e) => setFunctionalReqs(e.target.value)}
                    placeholder="What should the system do?"
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Non-Functional Requirements (1 per line)
                  </label>
                  <textarea
                    rows={7}
                    value={nonFunctionalReqs}
                    onChange={(e) => setNonFunctionalReqs(e.target.value)}
                    placeholder="Latency, availability, consistency, QPS..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
              </div>
            )}

            {activeStep === "api-schema" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    API Contracts
                  </label>
                  <textarea
                    rows={7}
                    value={apiContracts}
                    onChange={(e) => setApiContracts(e.target.value)}
                    placeholder="POST /api/v1/..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Database Schema / Storage
                  </label>
                  <textarea
                    rows={7}
                    value={schemaDesign}
                    onChange={(e) => setSchemaDesign(e.target.value)}
                    placeholder="tables(id PK, ...)"
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground"
                  />
                </div>
              </div>
            )}

            {activeStep === "architecture" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Core Components (1 per line)
                  </label>
                  <textarea
                    rows={7}
                    value={components}
                    onChange={(e) => setComponents(e.target.value)}
                    placeholder="API Gateway, Redis, PostgreSQL, Queue..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Request &amp; Data Flow
                  </label>
                  <textarea
                    rows={7}
                    value={dataFlow}
                    onChange={(e) => setDataFlow(e.target.value)}
                    placeholder="Client -> Gateway -> Cache -> DB..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
              </div>
            )}

            {activeStep === "scale" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Scaling Strategy
                  </label>
                  <textarea
                    rows={7}
                    value={scalingStrategy}
                    onChange={(e) => setScalingStrategy(e.target.value)}
                    placeholder="Horizontal sharding, read replicas, CDN caching..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Failure Handling &amp; Resilience
                  </label>
                  <textarea
                    rows={7}
                    value={failureHandling}
                    onChange={(e) => setFailureHandling(e.target.value)}
                    placeholder="Retries, circuit breakers, dead-letter queues..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
              </div>
            )}

            {activeStep === "security" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Security &amp; Abuse Protection
                  </label>
                  <textarea
                    rows={7}
                    value={securityNotes}
                    onChange={(e) => setSecurityNotes(e.target.value)}
                    placeholder="Auth, rate limiting, input validation, encryption..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Architectural Trade-offs
                  </label>
                  <textarea
                    rows={7}
                    value={tradeoffs}
                    onChange={(e) => setTradeoffs(e.target.value)}
                    placeholder="Why SQL vs NoSQL, consistency vs latency..."
                    className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <button
              type="button"
              disabled={activeStepIndex === 0}
              onClick={() => setActiveStep(STEPS[activeStepIndex - 1].id)}
              className="rounded-xl border border-border bg-surface-muted px-4 py-2 text-xs font-semibold text-foreground disabled:opacity-40"
            >
              ← Previous Step
            </button>
            {activeStepIndex < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveStep(STEPS[activeStepIndex + 1].id)}
                className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
              >
                Next Step →
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-50"
              >
                {saving ? "Evaluating..." : "Finish & Evaluate Design"}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Saved Designs */}
      {designs.length > 0 && (
        <section className="rounded-2xl border border-border bg-surface-solid p-5">
          <h2 className="text-sm font-bold text-foreground">Your Saved System Designs</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-foreground">{d.title}</div>
                  <div className="text-muted">{d.topicSlug}</div>
                </div>
                <span className="rounded-lg bg-accent-soft px-2.5 py-1 font-bold text-accent">
                  {d.totalScore}/100
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
