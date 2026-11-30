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

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PUBLIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/daily-challenge" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : route === "/problems" || route === "/contests" ? 0.9 : 0.7,
  }));
}
