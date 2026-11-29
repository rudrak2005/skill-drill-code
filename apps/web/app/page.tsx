"use client";

import { useEffect, useState } from "react";
import { GuestLanding } from "../components/home/guest-landing";
import type { ContestItem, PublicProblemItem } from "../components/home/home-types";
import { getCurrentUser } from "../lib/auth-api";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

export default function RootLandingPage() {
  const [publicProblems, setPublicProblems] = useState<PublicProblemItem[]>([]);
  const [upcomingContests, setUpcomingContests] = useState<ContestItem[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getCurrentUser()
      .then((u) => {
        if (!cancelled && u) setIsAuthenticated(true);
      })
      .catch(() => {});

    if (!API_BASE) return;

    Promise.all([
      fetch(`${API_BASE}/problems?limit=5`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(`${API_BASE}/contests`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([probRaw, contestRaw]) => {
      if (cancelled) return;
      const probs = probRaw?.data?.data ?? probRaw?.data ?? [];
      if (Array.isArray(probs)) setPublicProblems(probs.slice(0, 5));

      const contests = contestRaw?.data?.items ?? contestRaw?.data ?? [];
      if (Array.isArray(contests)) setUpcomingContests(contests.slice(0, 4));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <GuestLanding
      publicProblems={publicProblems}
      upcomingContests={upcomingContests}
      isAuthenticated={isAuthenticated}
    />
  );
}
