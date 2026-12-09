import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SkillDrillCode — Coding & Interview Workspace",
    short_name: "SkillDrillCode",
    description:
      "Responsive coding, daily challenges, progress analytics, notifications, and Skill Passport PWA.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f3f5f9",
    theme_color: "#4f46e5",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Daily Challenge",
        short_name: "Challenge",
        url: "/daily-challenge",
      },
      {
        name: "Problems",
        short_name: "Problems",
        url: "/problems",
      },
      {
        name: "Home",
        short_name: "Home",
        url: "/",
      },
      {
        name: "Notifications",
        short_name: "Alerts",
        url: "/notifications",
      },
      {
        name: "Skill Passport",
        short_name: "Passport",
        url: "/passport",
      },
    ],
  };
}
