import type { MetadataRoute } from "next";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

const PUBLIC_ROUTES = [
  "",
  "/problems",
  "/contests",
  "/daily-challenge",
  "/community",
  "/forums",
  "/study-groups",
  "/roadmap",
  "/sql-workspace",
  "/dbms",
  "/oop",
  "/system-design",
  "/interview",
  "/projects",
  "/visualization",
  "/jobs",
  "/mobile",
  "/support",
  "/terms",
  "/privacy",
];

async function fetchPublishedProblemSlugs(): Promise<string[]> {
  const apiBase = (
    process.env.API_INTERNAL_URL
      ? `${process.env.API_INTERNAL_URL.replace(/\/+$/, "")}/api/v1`
      : process.env.NEXT_PUBLIC_API_BASE_URL ?? ""
  ).replace(/\/+$/, "");

  if (!apiBase) return [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${apiBase}/problems?page=1&limit=50`, {
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: { data?: Array<{ slug?: string }> } | Array<{ slug?: string }>;
    };
    const rows = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.data?.data)
        ? json.data.data
        : [];
    return rows
      .map((r) => r.slug)
      .filter((s): s is string => typeof s === "string" && s.length > 0);
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/daily-challenge" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : route === "/problems" || route === "/contests" ? 0.9 : 0.7,
  }));

  const slugs = await fetchPublishedProblemSlugs();
  const problemEntries: MetadataRoute.Sitemap = slugs.map((slug) => ({
    url: `${SITE_URL}/problems/${encodeURIComponent(slug)}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...staticEntries, ...problemEntries];
}
