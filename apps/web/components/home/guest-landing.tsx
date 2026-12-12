"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "../ui/icons";
import { BrandLogo } from "../ui/brand-logo";
import type { ContestItem, PublicProblemItem } from "./home-types";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

type LandingHighlights = {
  stats: {
    totalProblems: number;
    totalContests: number;
    totalUsers: number;
    totalCommunityPosts: number;
  };
  contests: Array<{
    id: string;
    slug: string;
    title: string;
    description: string | null;
    startsAt: string;
    endsAt: string;
    timeState: "UPCOMING" | "LIVE" | "ENDED";
    participantCount: number;
    problemCount: number;
  }>;
  leaderboard: Array<{
    rank: number;
    userId: string;
    displayName: string;
    username: string | null;
    rating: number;
    totalXp: number;
  }>;
  communityFeedback: Array<{
    id: string;
    title: string;
    content: string;
    topicCategory: string;
    likesCount: number;
    commentsCount: number;
    createdAt: string;
    authorName: string;
    authorUsername: string | null;
  }>;
};

export function GuestLanding({
  isAuthenticated = false,
  showHeader = true,
}: {
  publicProblems?: PublicProblemItem[];
  upcomingContests?: ContestItem[];
  isAuthenticated?: boolean;
  showHeader?: boolean;
}) {
  const [highlights, setHighlights] = useState<LandingHighlights | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!API_BASE) return;
    let cancelled = false;
    fetch(`${API_BASE}/contests/landing-highlights`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        if (cancelled || !raw) return;
        setHighlights((raw?.data ?? raw) as LandingHighlights);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* 1. CLEAN BLUE & WHITE TOP NAVBAR (Landing page only) */}
      {showHeader && (
        <header className="sticky top-0 z-30 border-b border-border/70 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" aria-label="SkillDrillCode home" className="flex items-center">
            <BrandLogo size={36} />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-muted md:flex">
            <Link href="/engineering-lab" className="transition hover:text-accent">
              Engineering Lab
            </Link>
            <Link href="/problems" className="transition hover:text-accent">
              Problems
            </Link>
            <Link href="/contests" className="transition hover:text-accent">
              Contests
            </Link>
            <Link href="/sql-workspace" className="transition hover:text-accent">
              SQL &amp; DBMS
            </Link>
            <Link href="/system-design" className="transition hover:text-accent">
              System Design
            </Link>
            <Link href="/community" className="transition hover:text-accent">
              Community
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                href="/home"
                className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
              >
                Open Home →
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl border border-border bg-surface-muted px-3.5 py-2 text-xs font-medium text-foreground transition hover:border-accent/40"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
        </header>
      )}

      {/* 2. WHITE & BLUE ISOMETRIC SURFSKY HERO */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 lg:pt-14 lg:pb-18">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-10">
          {/* Subtle architectural dot grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(rgba(59,130,246,0.18) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          <div className="relative z-10 grid items-center gap-10 lg:grid-cols-12">
            {/* Left: White & Blue Isometric Circuit Problem List Diagram (Surfsky-inspired) */}
            <div className="relative lg:col-span-7">
              <div className="relative mx-auto max-w-xl rounded-2xl border border-border bg-background/80 p-5 sm:p-7">
                {/* SVG Dashed Circuit Connector Lines */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 520 300"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  fill="none"
                >
                  <path
                    d="M 110 85 L 110 215 L 185 180"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeDasharray="4 4"
                    className="text-accent/50"
                  />
                  <path
                    d="M 335 120 L 415 75 L 445 145"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeDasharray="4 4"
                    className="text-accent/50"
                  />
                  <path
                    d="M 270 215 L 365 250 L 445 185"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeDasharray="4 4"
                    className="text-border"
                  />
                </svg>

                {/* Top Row: Floating White Code Card + Top-Right Cube Node */}
                <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                  <div className="w-full max-w-[235px] rounded-xl border border-border bg-surface p-3 shadow-sm">
                    <div className="flex items-center justify-between border-b border-border pb-1.5 text-[10px]">
                      <span className="font-mono font-semibold text-accent">
                        problem_solve.cpp
                      </span>
                      <span className="rounded bg-accent-soft px-1.5 py-0.5 font-semibold text-accent">
                        AC
                      </span>
                    </div>
                    <pre className="mt-2 overflow-x-auto font-mono text-[10px] leading-4 text-foreground">
{`// ${highlights?.stats?.totalProblems ?? 606} Verified Problems
int solve(vector<int>& a) {
  return binarySearch(a);
}`}
                    </pre>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-surface px-3 py-2 shadow-sm">
                    <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                      <Icon name="sparkles" className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-[11px]">
                      <p className="font-semibold text-foreground">AI Judge</p>
                      <p className="text-[10px] text-muted">4 Languages</p>
                    </div>
                  </div>
                </div>

                {/* Center: Tilted White & Blue Isometric 3x3 Problem List Board */}
                <div className="relative z-10 my-5 flex justify-center">
                  <div className="w-full max-w-[330px] -rotate-2 rounded-2xl border-2 border-accent/60 bg-surface p-3.5 shadow-[0_14px_34px_rgba(15,23,42,0.10)] transition duration-300 hover:rotate-0">
                    <div className="mb-2 flex items-center justify-between text-[10px] font-semibold">
                      <span className="text-accent">PROBLEM LIST MATRIX</span>
                      <span className="text-muted">{highlights?.stats?.totalProblems ?? 606} Live</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { name: "Rookie", sub: "18" },
                        { name: "Core", sub: "20" },
                        { name: "Elite", sub: "22" },
                        { name: "Apex", sub: "97" },
                        { name: "DSA Hub", sub: String(highlights?.stats?.totalProblems ?? 606), active: true },
                        { name: "Quantum", sub: "45" },
                        { name: "Arrays", sub: "26+" },
                        { name: "Trees", sub: "15+" },
                        { name: "Graphs", sub: "10" },
                      ].map((tile) => (
                        <div
                          key={tile.name}
                          className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center ${
                            tile.active
                              ? "border-accent bg-accent text-accent-foreground shadow-xs"
                              : "border-border bg-surface-muted/70 text-foreground"
                          }`}
                        >
                          <span className="text-[10px] font-semibold leading-tight">
                            {tile.name}
                          </span>
                          <span
                            className={`mt-0.5 font-mono text-[9px] ${
                              tile.active ? "text-accent-foreground/85" : "text-accent"
                            }`}
                          >
                            {tile.sub}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Bottom-Left Cube Node + Bottom-Right Search Pill */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 shadow-xs">
                    <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                      <Icon name="database" className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-[11px]">
                      <p className="font-semibold text-foreground">SQL &amp; DBMS</p>
                      <p className="text-[10px] text-muted">Live Sandbox</p>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-[11px] font-medium text-muted shadow-xs">
                    <Icon name="search" className="h-3.5 w-3.5" />
                    <span>Curated Problem List</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Clean Headline & Dual CTAs (Surfsky bottom-right balance) */}
            <div className="space-y-5 lg:col-span-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft px-3.5 py-1 text-xs font-semibold text-accent">
                <Icon name="sparkles" className="h-3.5 w-3.5" />
                SkillDrillCode • Coding &amp; Interview Arena
              </span>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:leading-[1.15]">
                Structured coding practice for{" "}
                <span className="text-accent">confident tech interviews.</span>
              </h1>

              <p className="text-sm leading-7 text-muted">
                Solve {highlights?.stats?.totalProblems ?? 606} pattern-verified
                DSA problems across 6 tiers, practice SQL &amp; DBMS labs, join
                rated contests, and learn with an integrated AI coach.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated ? (
                  <Link
                    href="/home"
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover"
                  >
                    Open Home Dashboard →
                  </Link>
                ) : (
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover"
                  >
                    Start practicing for free
                  </Link>
                )}
                <Link
                  href="/problems"
                  className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface-solid px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-surface-muted"
                >
                  Explore Problems
                </Link>
              </div>
            </div>
          </div>
        </div>
        </section>
      </main>

      {/* 7. FOOTER */}
      <footer className="border-t border-border bg-surface py-6 text-xs text-muted">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <p className="font-medium text-foreground">
            Copyright © 2026 SkillDrillCode
          </p>

          <div className="relative flex flex-wrap items-center gap-5">
            <Link href="/support" className="transition hover:text-accent">
              Support
            </Link>
            <Link href="/terms" className="transition hover:text-accent">
              Terms
            </Link>
            <Link href="/privacy" className="transition hover:text-accent">
              Privacy
            </Link>
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 font-medium text-foreground transition hover:text-accent"
            >
              More
              <Icon name="chevron-down" className="h-3.5 w-3.5" />
            </button>

            {moreOpen && (
              <div className="absolute right-0 bottom-8 z-40 w-44 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
                {[
                  { label: "Problems Library", href: "/problems" },
                  { label: "Live Contests", href: "/contests" },
                  { label: "Community", href: "/community" },
                  { label: "Accessibility", href: "/accessibility" },
                  { label: "Release v1.0", href: "/release" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className="block rounded-lg px-3 py-1.5 text-xs text-foreground transition hover:bg-surface-muted hover:text-accent"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
