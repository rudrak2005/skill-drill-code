import type { MetadataRoute } from "next";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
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
          "/profile/",
        ],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/settings",
          "/bookmarks",
          "/proctoring",
          "/hardening",
          "/release",
          "/offline",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
