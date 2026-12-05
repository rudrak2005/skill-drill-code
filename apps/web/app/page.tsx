"use client";

import { useEffect, useState } from "react";
import { GuestLanding } from "../components/home/guest-landing";
import { getCurrentUser } from "../lib/auth-api";

export default function RootLandingPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getCurrentUser()
      .then((u) => {
        if (!cancelled && u) setIsAuthenticated(true);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <GuestLanding
      publicProblems={[]}
      upcomingContests={[]}
      isAuthenticated={isAuthenticated}
    />
  );
}
