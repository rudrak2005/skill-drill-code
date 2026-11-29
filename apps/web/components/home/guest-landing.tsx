"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "../ui/icons";
import { BrandLogo } from "../ui/brand-logo";
import {
  formatCountdown,
  type ContestItem,
  type PublicProblemItem,
} from "./home-types";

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

const SYNAPSE_LEFT = [
  { label: "DSA 100+ Bank", meta: "101 problems", icon: "code" as IconName },
  { label: "SQL & DBMS Labs", meta: "Live queries", icon: "database" as IconName },
  { label: "System Design", meta: "Visual canvas", icon: "layers" as IconName },
  { label: "Rated Contests", meta: "Timed sprints", icon: "trophy" as IconName },
];

const SYNAPSE_RIGHT = [
  { label: "Multi-Lang Judge", meta: "C++ · Py · JS · Java", icon: "play" as IconName },
  { label: "AI Big-O Coach", meta: "Code review", icon: "sparkles" as IconName },
  { label: "Think Before Code", meta: "Dry-run plan", icon: "book-open" as IconName },
  { label: "Contest Rankings", meta: "Global rating", icon: "chart" as IconName },
];

const CORE_FEATURES: Array<{
  title: string;
  description: string;
  category: string;
  href: string;
  icon: IconName;
}> = [
  {
    title: "100+ Curated DSA Problems",
    description:
      "Six progressive tiers from Rookie to Mindbend across 26 topic groups, with visual diagrams and verified sample tests.",
    category: "DSA Bank",
    href: "/problems",
    icon: "code",
  },
  {
    title: "Multi-Language Cloud Judge",
    description:
      "Run and submit in C++, Python, JavaScript, and Java with deterministic verdicts, runtime, and memory telemetry.",
    category: "Execution",
    href: "/problems",
    icon: "play",
  },
  {
    title: "AI Learning & Optimization Coach",
    description:
      "Structured pre-code planning, progressive hints, language translation, and Big-O complexity reviews.",
    category: "AI Coach",
    href: "/daily-challenge",
    icon: "sparkles",
  },
  {
    title: "SQL & DBMS Interactive Labs",
    description:
      "Write and verify relational queries, joins, indexing, normalization, and transaction scenarios directly in-browser.",
    category: "Databases",
    href: "/sql-workspace",
    icon: "database",
  },
  {
    title: "System Design Canvas",
    description:
      "Design distributed architectures, caches, load balancers, and queues on a distraction-free visual canvas.",
    category: "Architecture",
    href: "/system-design",
    icon: "layers",
  },
  {
    title: "Live Contests & Streaks",
    description:
      "Compete in rated contests, keep your Daily Challenge streak alive, and track long-term consistency.",
    category: "Contests",
    href: "/contests",
    icon: "trophy",
  },
];

export function GuestLanding({
  publicProblems,
  upcomingContests,
  isAuthenticated = false,
  showHeader = true,
}: {
  publicProblems: PublicProblemItem[];
  upcomingContests: ContestItem[];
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

  const contestCards = highlights?.contests ?? [];
  const leaderboard = highlights?.leaderboard ?? [];
  const communityFeedback = highlights?.communityFeedback ?? [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* 1. CLEAN BLUE & WHITE TOP NAVBAR (Landing page only) */}
      {showHeader && (
        <header className="sticky top-0 z-30 border-b border-border/70 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" aria-label="SkillDrillCode home" className="flex items-center">
            <BrandLogo size={36} />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-muted md:flex">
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
{`// 101 Verified Problems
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
                  <div className="w-full max-w-[330px] -rotate-2 rounded-2xl border-2 border-accent/60 bg-surface p-3.5 shadow-[0_14px_34px_rgba(37,99,235,0.12)] transition duration-300 hover:rotate-0">
                    <div className="mb-2 flex items-center justify-between text-[10px] font-semibold">
                      <span className="text-accent">PROBLEM LIST MATRIX</span>
                      <span className="text-muted">101 Live</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { name: "Rookie", sub: "18" },
                        { name: "Core", sub: "20" },
                        { name: "Elite", sub: "22" },
                        { name: "Apex", sub: "16" },
                        { name: "DSA Hub", sub: "101", active: true },
                        { name: "Quantum", sub: "14" },
                        { name: "Arrays", sub: "26+" },
                        { name: "Trees", sub: "15+" },
                        { name: "Mindbend", sub: "10" },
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

                  <Link
                    href="/problems"
                    className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-surface px-3.5 py-1.5 text-[11px] font-semibold text-accent shadow-xs transition hover:bg-accent-soft"
                  >
                    <Icon name="search" className="h-3.5 w-3.5" />
                    <span>Browse Problem List →</span>
                  </Link>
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
                Structured coding arenas,{" "}
                <span className="text-accent">unstoppable interview prep.</span>
              </h1>

              <p className="text-sm leading-7 text-muted">
                Solve {highlights?.stats?.totalProblems ?? 101} pattern-verified
                DSA problems across 6 tiers, practice SQL &amp; DBMS labs, join
                rated contests, and learn with an integrated AI coach.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated ? (
                  <Link
                    href="/home"
                    className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-xs transition hover:opacity-90"
                  >
                    Open Home Dashboard →
                  </Link>
                ) : (
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-xs transition hover:opacity-90"
                  >
                    Start Practicing Free →
                  </Link>
                )}
                <Link
                  href="/problems"
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-muted px-5 py-2.5 text-sm font-medium text-foreground transition hover:border-accent/40"
                >
                  Explore Problems
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SYNAPSE-INSPIRED CONNECTED WORKFLOW HUB (Blue & White) */}
      <section className="border-y border-border bg-surface/60 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Everything connected in one calm workflow.
            </h2>
            <p className="mt-2.5 text-sm leading-6 text-muted">
              From problem discovery and pre-code planning to live judging and
              contest rankings — every step flows cleanly in one workspace.
            </p>
          </div>

          <div className="mt-10 grid items-center gap-6 rounded-2xl border border-border bg-background p-5 sm:p-8 lg:grid-cols-11">
            {/* Left Track Nodes */}
            <div className="space-y-2.5 lg:col-span-4">
              {SYNAPSE_LEFT.map((node) => (
                <div
                  key={node.label}
                  className="flex items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Icon name={node.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs font-medium text-foreground sm:text-sm">
                      {node.label}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted">{node.meta}</span>
                </div>
              ))}
            </div>

            {/* Center Hub */}
            <div className="flex flex-col items-center justify-center gap-3 lg:col-span-3">
              <div className="hidden h-px w-full bg-border lg:block" />
              <div className="flex flex-col items-center rounded-2xl border border-accent/30 bg-surface px-6 py-5 text-center shadow-xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <Icon name="sparkles" className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-foreground">
                  SkillDrillCode Core
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  AI Coach · Cloud Judge
                </p>
              </div>
              <div className="hidden h-px w-full bg-border lg:block" />
            </div>

            {/* Right Output Nodes */}
            <div className="space-y-2.5 lg:col-span-4">
              {SYNAPSE_RIGHT.map((node) => (
                <div
                  key={node.label}
                  className="flex items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground">
                      <Icon name={node.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs font-medium text-foreground sm:text-sm">
                      {node.label}
                    </span>
                  </div>
                  <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                    {node.meta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. REAL CONTESTS (JOIN CONTEST) & CONTEST RANK LEADERBOARD */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Join Live &amp; Upcoming Contests
                </h2>
                <p className="text-xs text-muted">
                  Compete on rated problem sets and climb the leaderboard
                </p>
              </div>
              <Link
                href="/contests"
                className="text-xs font-semibold text-accent hover:underline"
              >
                All Contests →
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {contestCards.length === 0 && upcomingContests.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface-muted/50 p-4 text-xs text-muted">
                  No contests scheduled right now.{" "}
                  <Link href="/contests" className="font-semibold text-accent hover:underline">
                    Explore Past Contests
                  </Link>
                </div>
              ) : (
                (contestCards.length > 0
                  ? contestCards
                  : upcomingContests.map((c) => ({
                      id: c.id,
                      slug: c.slug,
                      title: c.title,
                      description: null,
                      startsAt: c.startsAt,
                      endsAt: c.endsAt ?? c.startsAt,
                      timeState: "UPCOMING" as const,
                      participantCount: 0,
                      problemCount: 0,
                    }))
                ).map((contest) => (
                  <div
                    key={contest.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-muted/50 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            contest.timeState === "LIVE"
                              ? "border-accent/30 bg-accent-soft text-accent"
                              : "border-border bg-surface text-muted"
                          }`}
                        >
                          {contest.timeState}
                        </span>
                        <span className="text-[11px] text-muted">
                          {contest.participantCount} joined · {contest.problemCount} problems
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-sm font-semibold text-foreground">
                        {contest.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {contest.timeState === "UPCOMING"
                          ? formatCountdown(contest.startsAt)
                          : new Date(contest.startsAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Link
                      href={`/contests/${contest.slug}`}
                      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
                    >
                      {contest.timeState === "ENDED" ? "View Standings →" : "Join Contest →"}
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Contest Rank Leaderboard
                </h2>
                <p className="text-xs text-muted">
                  Top rated coders on SkillDrillCode
                </p>
              </div>
              <Link
                href="/contests"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Rankings →
              </Link>
            </div>

            <div className="mt-4 space-y-2">
              {leaderboard.length === 0 ? (
                <p className="rounded-xl border border-border bg-surface-muted/50 p-4 text-xs text-muted">
                  Leaderboard ranks will appear here once coders join contests.
                </p>
              ) : (
                leaderboard.map((entry) => (
                  <div
                    key={entry.userId}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/50 px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                          entry.rank <= 3
                            ? "border-accent/30 bg-accent-soft text-accent"
                            : "border-border bg-surface text-muted"
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
                          {entry.displayName}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          {entry.totalXp} XP
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-accent">
                      {entry.rating}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. REAL COMMUNITY FEEDBACK & PUBLIC PRACTICE PREVIEW */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Community User Feedback
                </h2>
                <p className="text-xs text-muted">
                  Real notes and approaches shared by coders
                </p>
              </div>
              <Link
                href="/community"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Open Community →
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {communityFeedback.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface-muted/50 p-4 text-xs text-muted">
                  No community posts yet.{" "}
                  <Link href="/community" className="font-semibold text-accent hover:underline">
                    Share the first feedback
                  </Link>
                </div>
              ) : (
                communityFeedback.map((post) => (
                  <Link
                    key={post.id}
                    href="/community"
                    className="block rounded-xl border border-border bg-surface-muted/50 p-4 transition hover:border-accent/40"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        {post.authorName}
                      </span>
                      <span className="rounded-md border border-accent/25 bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
                        {post.topicCategory}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-foreground">
                      {post.title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      {post.content}
                    </p>
                    <div className="mt-2.5 flex items-center gap-4 text-[11px] text-muted">
                      <span>{post.likesCount} likes</span>
                      <span>{post.commentsCount} comments</span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Public Practice Preview
                </h2>
                <p className="text-xs text-muted">
                  {highlights?.stats?.totalProblems ?? 101} published DSA problems ready to solve
                </p>
              </div>
              <Link
                href="/problems"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Browse All →
              </Link>
            </div>
            <div className="mt-4 space-y-2.5">
              {publicProblems.length === 0 ? (
                <p className="text-sm text-muted">
                  Explore curated DSA and competitive programming problems in the Problems workspace.
                </p>
              ) : (
                publicProblems.map((prob) => (
                  <Link
                    key={prob.id}
                    href={`/problems/${prob.slug}`}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/50 px-4 py-3 transition hover:border-accent/40"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {prob.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {prob.topics?.map((t) => t.name).slice(0, 2).join(" • ") ||
                          "Algorithms"}
                      </p>
                    </div>
                    <span className="rounded-lg border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase text-accent">
                      {prob.difficulty}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. PLATFORM FEATURES GRID */}
      <section className="border-t border-border bg-surface/40 py-14">
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Platform Capabilities
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Built for disciplined technical preparation
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_FEATURES.map((feat) => (
              <Link
                key={feat.title}
                href={feat.href}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 transition hover:border-accent/40"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Icon name={feat.icon} className="h-4 w-4" />
                    </span>
                    <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                      {feat.category}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-xs leading-6 text-muted sm:text-sm">
                    {feat.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent">
                  Explore <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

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
