import { NextResponse } from "next/server";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export function GET() {
  const body = `# SkillDrillCode

> Competitive programming, DSA learning, SQL/DBMS/OOP/System Design labs, and AI-assisted technical interview preparation workspace.

## Public Practice Tracks
- [Home](${SITE_URL}/): Overview of SkillDrillCode, featured problems, and upcoming contests.
- [DSA Problem Library](${SITE_URL}/problems): Curated 6-level progression path (Rookie to Mindbend) with topic flow maps and live code execution.
- [Daily Challenge](${SITE_URL}/daily-challenge): Daily algorithmic practice challenge.
- [SQL Workspace](${SITE_URL}/sql-workspace): Interactive SQL challenge bank with schema explorer and query runner.
- [DBMS Lab](${SITE_URL}/dbms): Database design, normalization, and ER/sequence diagramming challenges.
- [OOP Practice](${SITE_URL}/oop): Object-oriented design challenges in Java, C++, Python, and TypeScript.
- [System Design Studio](${SITE_URL}/system-design): Interactive architecture canvas, live request flow trace, and 12-dimension scoring.
- [Algorithm Visualizer](${SITE_URL}/visualization): Step-by-step playback for sorting, graph traversal, and DSA algorithms.
- [Contests](${SITE_URL}/contests): Rated coding contests and leaderboards.
- [Learning Roadmap](${SITE_URL}/roadmap): Structured topic-by-topic preparation roadmap.

## Documentation & Policies
- [Privacy Policy](${SITE_URL}/privacy): Data handling, cookie preferences, and user rights.
- [Terms & Conditions](${SITE_URL}/terms): Platform rules, fair play, and acceptable use.
- [Support](${SITE_URL}/support): Help and contact resources.
- [XML Sitemap](${SITE_URL}/sitemap.xml): Canonical indexable URLs.
`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
