import type { MetadataRoute } from "next";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://code.skill-drill-code.workers.dev"
    : "http://localhost:3000")
).replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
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
          "/interview",
          "/projects",
          "/visualization",
          "/skill-graph",
          "/assessments",
          "/jobs",
          "/support",
          "/accessibility",
          "/privacy",
          "/terms",
          "/llms.txt",
        ],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
          "/onboarding",
          "/settings",
          "/bookmarks",
          "/notifications",
          "/billing",
          "/recruiter",
          "/proctoring",
          "/integrity",
          "/progress",
          "/recommendations",
          "/hardening",
          "/release",
          "/offline",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
