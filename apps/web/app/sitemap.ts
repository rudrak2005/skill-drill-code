import type { MetadataRoute } from "next";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://code.skill-drill-code.workers.dev"
    : "http://localhost:3000")
).replace(/\/+$/, "");

export const revalidate = 3600;

const PUBLIC_ROUTES = [
  "",
  "/problems",
  "/simulation-arena",
  "/contests",
  "/daily-challenge",
  "/company-bank",
  "/community",
  "/forums",
  "/study-groups",
  "/roadmap",
  "/sql-workspace",
  "/dbms",
  "/oop",
  "/system-design",
  "/engineering-lab",
  "/engineering-lab/system-design",
  "/engineering-lab/interviews",
  "/interview",
  "/projects",
  "/visualization",
  "/skill-graph",
  "/assessments",
  "/jobs",
  "/mobile",
  "/support",
  "/accessibility",
  "/terms",
  "/privacy",
];

function getApiBase(): string {
  return (
    process.env.API_INTERNAL_URL
      ? `${process.env.API_INTERNAL_URL.replace(/\/+$/, "")}/api/v1`
      : process.env.NEXT_PUBLIC_API_BASE_URL ?? ""
  ).replace(/\/+$/, "");
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4000): Promise<unknown | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchPublishedProblemSlugs(): Promise<string[]> {
  const apiBase = getApiBase();
  if (!apiBase || !apiBase.startsWith("http")) return [];

  const catalogJson = (await fetchJsonWithTimeout(`${apiBase}/problems/catalog`)) as {
    data?: { data?: Array<{ slug?: string }> } | Array<{ slug?: string }>;
  } | null;

  const catalogRows = Array.isArray(catalogJson?.data)
    ? catalogJson.data
    : Array.isArray(catalogJson?.data?.data)
      ? catalogJson.data.data
      : null;

  if (catalogRows && catalogRows.length > 0) {
    return Array.from(
      new Set(
        catalogRows
          .map((r) => r.slug)
          .filter((s): s is string => typeof s === "string" && s.length > 0),
      ),
    );
  }

  const listJson = (await fetchJsonWithTimeout(`${apiBase}/problems?page=1&limit=50`)) as {
    data?: { data?: Array<{ slug?: string }> } | Array<{ slug?: string }>;
  } | null;
  const rows = Array.isArray(listJson?.data)
    ? listJson.data
    : Array.isArray(listJson?.data?.data)
      ? listJson.data.data
      : [];
  return Array.from(
    new Set(
      rows
        .map((r) => r.slug)
        .filter((s): s is string => typeof s === "string" && s.length > 0),
    ),
  );
}

async function fetchSimulationCodes(): Promise<string[]> {
  const apiBase = getApiBase();
  if (!apiBase || !apiBase.startsWith("http")) return [];

  const simJson = (await fetchJsonWithTimeout(
    `${apiBase}/simulation-arena/problems?page=1&limit=150`,
  )) as {
    data?: { items?: Array<{ code?: string }> } | Array<{ code?: string }>;
    items?: Array<{ code?: string }>;
  } | null;

  const items = Array.isArray(simJson?.items)
    ? simJson.items
    : Array.isArray(simJson?.data)
      ? simJson.data
      : Array.isArray(simJson?.data?.items)
        ? simJson.data.items
        : [];

  return Array.from(
    new Set(
      items
        .map((r) => r.code)
        .filter((c): c is string => typeof c === "string" && c.length > 0),
    ),
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency:
      route === "" || route === "/daily-challenge" ? "daily" : "weekly",
    priority:
      route === ""
        ? 1.0
        : route === "/problems" ||
            route === "/simulation-arena" ||
            route === "/contests"
          ? 0.9
          : 0.7,
  }));

  const [slugs, simCodes] = await Promise.all([
    fetchPublishedProblemSlugs(),
    fetchSimulationCodes(),
  ]);

  const problemEntries: MetadataRoute.Sitemap = slugs.map((slug) => ({
    url: `${SITE_URL}/problems/${encodeURIComponent(slug)}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const simulationEntries: MetadataRoute.Sitemap = simCodes.map((code) => ({
    url: `${SITE_URL}/simulation-arena/${encodeURIComponent(code)}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...staticEntries, ...problemEntries, ...simulationEntries];
}
