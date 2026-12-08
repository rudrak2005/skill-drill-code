export type ProblemDifficulty =
  | "ROOKIE"
  | "CORE"
  | "ELITE"
  | "APEX"
  | "QUANTUM"
  | "MINDBEND";

export interface ProblemTag {
  slug: string;
  name: string;
}

export interface ProblemSummary {
  id: string;
  slug: string;
  title: string;
  difficulty: ProblemDifficulty;
  publishedAt: string | null;
  tags: ProblemTag[];
  topics: ProblemTag[];
}

export interface ProblemsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ProblemsListResponse {
  data: ProblemSummary[];
  pagination: ProblemsPagination;
}

export interface PublicProblem extends ProblemSummary {
  statement: string;
  inputFormat: string;
  outputFormat: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  constraints: Array<{
    label: string;
    description: string;
  }>;
  examples: Array<{
    input: string;
    output: string;
    explanation: string | null;
  }>;
}

export interface ListProblemParams {
  page?: number;
  limit?: number;
  search?: string;
  difficulty?: ProblemDifficulty | "";
  tag?: string;
}

export interface ProblemSubmission {
  submissionId: string;
  sourceCode?: string;
  language: string;
  verdict: string;
  passedTestCases: number;
  totalTestCases: number;
  executionTimeMs: number | null;
  memoryKb: number | null;
  submittedAt: string;
}

export interface ProblemSubmissionHistoryResponse {
  problem: {
    slug: string;
    title: string;
    difficulty: ProblemDifficulty;
  };
  data: ProblemSubmission[];
  pagination: ProblemsPagination;
}

export interface ProgressSummary {
  totals: {
    submissions: number;
    acceptedSubmissions: number;
    solvedProblems: number;
    acceptanceRatePercent: number;
  };
  solvedProblems: Array<{
    slug: string;
    title: string;
    difficulty: ProblemDifficulty;
  }>;
  solvedProblemSlugs: string[];
  failedProblemSlugs?: string[];
  recentSubmissions: Array<ProblemSubmission & {
    problemSlug: string;
    problemTitle: string;
    difficulty: ProblemDifficulty | null;
  }>;
}

function resolveApiBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:4000";

  const base = configured.replace(/\/+$/, "");

  return base.endsWith("/api/v1") ? base : `${base}/api/v1`;
}

const API_BASE_URL = resolveApiBaseUrl();

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function unwrapEnvelope(payload: unknown): unknown {
  let current = payload;

  for (let index = 0; index < 3; index += 1) {
    if (
      !isRecord(current) ||
      !isRecord(current.data) ||
      "slug" in current ||
      "pagination" in current
    ) {
      break;
    }

    current = current.data;
  }

  return current;
}

async function requestJson(
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    credentials: "include",
    cache: "no-store",
    signal,
  });

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const body = unwrapEnvelope(payload);
    let message = `Request failed (${response.status}).`;

    if (isRecord(body)) {
      if (typeof body.message === "string") {
        message = body.message;
      } else if (Array.isArray(body.message)) {
        message = body.message.filter(
          (item): item is string => typeof item === "string",
        ).join("; ");
      }
    }

    throw new Error(message);
  }

  return unwrapEnvelope(payload);
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const PROGRESS_TTL_MS = 60 * 1000;

const listCache = new Map<string, { ts: number; data: ProblemsListResponse }>();
const problemCache = new Map<string, { ts: number; data: PublicProblem }>();
let progressCache: { ts: number; data: ProgressSummary } | null = null;
let allProblemsCache: { ts: number; data: ProblemSummary[] } | null = null;
let allProblemsInFlight: Promise<ProblemSummary[]> | null = null;

export async function listPublicProblems(
  params: ListProblemParams,
  signal?: AbortSignal,
): Promise<ProblemsListResponse> {
  const query = new URLSearchParams();

  query.set("page", String(params.page ?? 1));
  query.set("limit", String(params.limit ?? 10));

  if (params.search?.trim()) {
    query.set("search", params.search.trim());
  }

  if (params.difficulty) {
    query.set("difficulty", params.difficulty);
  }

  if (params.tag?.trim()) {
    query.set("tag", params.tag.trim().toLowerCase());
  }

  const cacheKey = query.toString();
  const cached = listCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const payload = await requestJson(
    `/problems?${cacheKey}`,
    signal,
  );

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.data) ||
    !isRecord(payload.pagination)
  ) {
    throw new Error("The problems API returned an invalid response.");
  }

  const result = payload as unknown as ProblemsListResponse;
  listCache.set(cacheKey, { ts: Date.now(), data: result });
  return result;
}

const CATALOG_STORAGE_KEY = "algoarena_problem_catalog_v1";

function readSessionCache<T>(key: string, ttlMs: number): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: T };
    if (typeof parsed.ts === "number" && Date.now() - parsed.ts < ttlMs && parsed.data) {
      return parsed.data;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeSessionCache<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore quota errors
  }
}

export async function listAllPublishedProblems(
  _signal?: AbortSignal,
): Promise<ProblemSummary[]> {
  if (allProblemsCache && Date.now() - allProblemsCache.ts < CACHE_TTL_MS) {
    return allProblemsCache.data;
  }
  const sessionHit = readSessionCache<ProblemSummary[]>(CATALOG_STORAGE_KEY, CACHE_TTL_MS);
  if (sessionHit) {
    allProblemsCache = { ts: Date.now(), data: sessionHit };
    return sessionHit;
  }
  if (allProblemsInFlight) {
    return allProblemsInFlight;
  }

  allProblemsInFlight = (async () => {
    try {
      const catalogPayload = await requestJson("/problems/catalog");
      const rawItems =
        isRecord(catalogPayload) && Array.isArray(catalogPayload.data)
          ? catalogPayload.data
          : isRecord(catalogPayload) &&
              isRecord(catalogPayload.data) &&
              Array.isArray(catalogPayload.data.data)
            ? catalogPayload.data.data
            : null;
      if (rawItems) {
        const items = rawItems as unknown as ProblemSummary[];
        allProblemsCache = { ts: Date.now(), data: items };
        writeSessionCache(CATALOG_STORAGE_KEY, items);
        return items;
      }
    } catch {
      // Fallback to paginated listing if catalog endpoint is unavailable
    }

    const first = await listPublicProblems({ page: 1, limit: 50 });
    const collected = [...first.data];
    const totalPages = first.pagination.totalPages;
    if (totalPages > 1) {
      const remaining = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
      const BATCH_SIZE = 6;
      for (let i = 0; i < remaining.length; i += BATCH_SIZE) {
        const batch = remaining.slice(i, i + BATCH_SIZE);
        const batchRes = await Promise.all(
          batch.map((p) => listPublicProblems({ page: p, limit: 50 })),
        );
        for (const pageRes of batchRes) {
          collected.push(...pageRes.data);
        }
      }
    }
    const unique = Array.from(new Map(collected.map((item) => [item.slug, item])).values());
    allProblemsCache = { ts: Date.now(), data: unique };
    writeSessionCache(CATALOG_STORAGE_KEY, unique);
    return unique;
  })().finally(() => {
    allProblemsInFlight = null;
  });

  return allProblemsInFlight;
}

export async function getPublicProblem(
  slug: string,
  signal?: AbortSignal,
): Promise<PublicProblem> {
  const cached = problemCache.get(slug);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const sessionKey = `algoarena_problem_${slug}`;
  const sessionHit = readSessionCache<PublicProblem>(sessionKey, CACHE_TTL_MS);
  if (sessionHit) {
    problemCache.set(slug, { ts: Date.now(), data: sessionHit });
    return sessionHit;
  }

  const payload = await requestJson(
    `/problems/${encodeURIComponent(slug)}`,
    signal,
  );

  if (
    !isRecord(payload) ||
    typeof payload.slug !== "string" ||
    typeof payload.title !== "string"
  ) {
    throw new Error("Problem not found or response is invalid.");
  }

  const result = payload as unknown as PublicProblem;
  problemCache.set(slug, { ts: Date.now(), data: result });
  writeSessionCache(sessionKey, result);
  return result;
}

export async function getMyProblemProgress(
  signal?: AbortSignal,
): Promise<ProgressSummary> {
  if (progressCache && Date.now() - progressCache.ts < PROGRESS_TTL_MS) {
    return progressCache.data;
  }

  const payload = await requestJson("/problems/progress/me", signal);

  if (
    !isRecord(payload) ||
    !isRecord(payload.totals) ||
    !Array.isArray(payload.solvedProblemSlugs) ||
    !Array.isArray(payload.solvedProblems)
  ) {
    throw new Error("The progress API returned an invalid response.");
  }

  const result = payload as unknown as ProgressSummary;
  progressCache = { ts: Date.now(), data: result };
  return result;
}

export async function getProblemSubmissionHistory(
  slug: string,
  page = 1,
  limit = 10,
  signal?: AbortSignal,
): Promise<ProblemSubmissionHistoryResponse> {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const payload = await requestJson(
    `/problems/${encodeURIComponent(slug)}/submissions?${query.toString()}`,
    signal,
  );

  if (
    !isRecord(payload) ||
    !isRecord(payload.problem) ||
    !Array.isArray(payload.data) ||
    !isRecord(payload.pagination)
  ) {
    throw new Error("The submission history API returned an invalid response.");
  }

  return payload as unknown as ProblemSubmissionHistoryResponse;
}