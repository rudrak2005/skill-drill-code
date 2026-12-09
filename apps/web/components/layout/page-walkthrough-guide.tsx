"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "../ui/button";
import { Icon, type IconName } from "../ui/icons";
import { Tooltip } from "../ui/tooltip";

interface GuideStep {
  title: string;
  description: string;
  icon: IconName;
  targetSelector?: string;
}

interface PageGuideConfig {
  key: string;
  pageName: string;
  steps: GuideStep[];
}

function getGuideForPath(pathname: string): PageGuideConfig {
  if (pathname === "/") {
    return {
      key: "landing",
      pageName: "Home",
      steps: [
        {
          title: "Explore Coding Tracks",
          description:
            "Start with the Problem Matrix or click 'Start practicing for free' to jump straight into structured DSA, SQL, and Simulation tracks.",
          icon: "sparkles",
          targetSelector: "main h1",
        },
        {
          title: "Quick Search Anywhere",
          description:
            "Search any problem title, topic, or slug from the top bar and press Enter to jump directly to matching challenges.",
          icon: "search",
          targetSelector: 'form[role="search"]',
        },
        {
          title: "AI Assistant & Theme",
          description:
            "Open the AI Assistant for platform help or switch between Light and Dark themes anytime from the top-right toolbar.",
          icon: "bot",
          targetSelector: 'button[aria-label="Toggle AI Assistant"]',
        },
      ],
    };
  }

  if (pathname === "/home") {
    return {
      key: "dashboard",
      pageName: "Dashboard",
      steps: [
        {
          title: "Your Daily Streak & Stats",
          description:
            "Track solved problems, active streak days, accuracy, and weekly goals at a glance from your dashboard summary.",
          icon: "chart",
          targetSelector: "main",
        },
        {
          title: "Quick Launch Tracks",
          description:
            "Jump into DSA Bank, SQL & DBMS, System Design, Mock Interviews, or the Algorithm Visualizer in one click.",
          icon: "layers",
          targetSelector: "nav[aria-label='Main navigation']",
        },
        {
          title: "Today's Challenge",
          description:
            "Solve one featured challenge each day to build consistency and keep your coding streak active.",
          icon: "trophy",
        },
      ],
    };
  }

  if (pathname === "/problems") {
    return {
      key: "problems",
      pageName: "DSA Problem Bank",
      steps: [
        {
          title: "Choose Your Arena Level",
          description:
            "Filter problems across 6 progressive tiers (Rookie to Mindbend) by clicking any level card in the Progression Path.",
          icon: "layers",
          targetSelector: "main section",
        },
        {
          title: "Search, Difficulty & Tag Filters",
          description:
            "Narrow down challenges by keyword, difficulty tier, or topic tag, then click Search to update the roadmap.",
          icon: "search",
          targetSelector: "form",
        },
        {
          title: "Topic Flow Roadmap",
          description:
            "Follow each topic's step-by-step challenge flow from left to right. Green cards mark solved problems; click any card to open the editor.",
          icon: "code",
          targetSelector: 'section[aria-labelledby="problem-list-heading"]',
        },
      ],
    };
  }

  if (pathname.startsWith("/problems/")) {
    return {
      key: "problem-workspace",
      pageName: "Coding Workspace",
      steps: [
        {
          title: "Read Problem & Zoom Diagram",
          description:
            "Review the scenario, examples, and constraints on the left. Click 'Expand & Zoom' on any Visual Diagram to inspect it at high resolution.",
          icon: "book-open",
          targetSelector: "main",
        },
        {
          title: "Plan, Code & Visualize",
          description:
            "Switch between 'Code & Run', 'Plan Before Code', and 'Visualizer' (custom code flowchart tracer) using the workspace toolbar.",
          icon: "code",
          targetSelector: 'nav[aria-label="Workspace tools and AI assistants"]',
        },
        {
          title: "AI Tools Dropdown",
          description:
            "Open 'AI Tools' for Hints, Explanation, Language Translation, Code Review, and Optimization without leaving your solution.",
          icon: "bot",
          targetSelector: 'nav[aria-label="Workspace tools and AI assistants"]',
        },
        {
          title: "Run & Submit Solution",
          description:
            "Test with Custom Input using 'Run Code', then click 'Submit Solution' to grade against all hidden test cases.",
          icon: "play",
          targetSelector: 'section[aria-labelledby="workspace-heading"]',
        },
      ],
    };
  }

  if (pathname === "/simulation-arena") {
    return {
      key: "simulation-arena",
      pageName: "Simulation Arena",
      steps: [
        {
          title: "Simulation Bank, Contests & Rankings",
          description:
            "Switch between the Simulation Bank, timed Simulation Contests, and the Public Leaderboard from the top bar.",
          icon: "trophy",
          targetSelector: "main",
        },
        {
          title: "Filter by Level or Topic",
          description:
            "Pick a progression level (L01–L06) or topic chip, or click 'Show all topics' to browse every simulation track.",
          icon: "layers",
        },
        {
          title: "Launch Any Challenge",
          description:
            "Click any challenge card to open its interactive simulation workspace, trace state transitions, and submit your solution.",
          icon: "play",
        },
      ],
    };
  }

  if (pathname.startsWith("/simulation-arena/")) {
    return {
      key: "simulation-workspace",
      pageName: "Simulation Workspace",
      steps: [
        {
          title: "Study State Transitions",
          description:
            "Review the simulation rules, input/output format, and visual diagram before writing your state-transition logic.",
          icon: "book-open",
          targetSelector: "main",
        },
        {
          title: "Code, Test & Submit",
          description:
            "Choose your language, test against sample inputs, and submit to verify edge cases and time limits.",
          icon: "code",
        },
      ],
    };
  }

  if (pathname === "/visualization") {
    return {
      key: "visualization",
      pageName: "Algorithm Visualizer",
      steps: [
        {
          title: "Interactive Algorithm Trace",
          description:
            "Select a problem or algorithm preset and use Play, Step Forward, and Step Back to watch pointers and data structures update live.",
          icon: "play",
          targetSelector: "main",
        },
        {
          title: "Custom Code Flowchart Tracer",
          description:
            "Scroll to the Custom Code Visualizer to paste your own code and array input, then trace its Live Workflow Flowchart line by line.",
          icon: "code",
        },
      ],
    };
  }

  if (pathname === "/sql" || pathname === "/dbms") {
    return {
      key: "sql-dbms",
      pageName: pathname === "/sql" ? "SQL Lab" : "DBMS Lab",
      steps: [
        {
          title: "Browse Curated Challenges",
          description:
            "Filter SQL/DBMS problems by difficulty or topic, then select a challenge to load its schema and sample tables.",
          icon: "database",
          targetSelector: "main",
        },
        {
          title: "Run Live Queries",
          description:
            "Write your SQL query in the sandbox editor and run it to inspect live result tables and schema verification.",
          icon: "play",
        },
      ],
    };
  }

  if (pathname === "/system-design") {
    return {
      key: "system-design",
      pageName: "System Design",
      steps: [
        {
          title: "Pick an Architecture Scenario",
          description:
            "Choose a real-world system design prompt and review scale targets, bottlenecks, and component tradeoffs.",
          icon: "network",
          targetSelector: "main",
        },
        {
          title: "Design & Review",
          description:
            "Structure your APIs, storage layer, caching, and scaling strategy using the interactive workspace.",
          icon: "layers",
        },
      ],
    };
  }

  if (pathname === "/contests" || pathname.startsWith("/contests/")) {
    return {
      key: "contests",
      pageName: "Contests",
      steps: [
        {
          title: "Join Live & Upcoming Contests",
          description:
            "Register for rated contests, view countdown timers, and check problem sets and scoring rules.",
          icon: "trophy",
          targetSelector: "main",
        },
        {
          title: "Track Standings",
          description:
            "Monitor live rankings and submission penalties on the contest leaderboard.",
          icon: "chart",
        },
      ],
    };
  }

  if (pathname === "/bookmarks") {
    return {
      key: "bookmarks",
      pageName: "My Lists & Bookmarks",
      steps: [
        {
          title: "Manage Your Lists",
          description:
            "Organize favorite problems and custom revision lists in one place so you can practice at your own pace.",
          icon: "bookmark",
          targetSelector: "main",
        },
      ],
    };
  }

  if (pathname === "/settings" || pathname === "/profile") {
    return {
      key: pathname.replace("/", ""),
      pageName: pathname === "/settings" ? "Settings" : "Profile",
      steps: [
        {
          title: "Personalize Your Workspace",
          description:
            "Update your profile, theme preference, notification channels, and coding preferences from this panel.",
          icon: "settings",
          targetSelector: "main",
        },
      ],
    };
  }

  return {
    key: "general",
    pageName: "Page Guide",
    steps: [
      {
        title: "Navigate Tracks Quickly",
        description:
          "Use the left sidebar to switch between Home, DSA Bank, SQL/DBMS, System Design, Simulation Arena, and Contests.",
        icon: "layers",
        targetSelector: 'nav[aria-label="Main navigation"]',
      },
      {
        title: "Search & AI Assistant",
        description:
          "Use the top search bar to jump to any problem, or open the AI Assistant for instant guidance.",
        icon: "sparkles",
        targetSelector: 'form[role="search"]',
      },
    ],
  };
}

export function PageWalkthroughGuide({ pathname }: { pathname: string }) {
  const guide = useMemo(() => getGuideForPath(pathname), [pathname]);
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [seenMap, setSeenMap] = useState<Record<string, boolean>>({});
  const [targetRect, setTargetRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);

  const storageKey = `skilldrill-guide-seen:${guide.key}`;
  const hasSeen = Boolean(seenMap[guide.key]);

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(storageKey) === "1";
    } catch {
      seen = true;
    }

    const frameId = window.requestAnimationFrame(() => {
      setSeenMap((prev) => ({ ...prev, [guide.key]: seen }));
      setStepIndex(0);
      if (!seen) {
        setOpen(true);
      } else {
        setOpen(false);
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [guide.key, storageKey]);

  const currentStep = guide.steps[stepIndex] ?? guide.steps[0];

  useEffect(() => {
    if (!open || !currentStep?.targetSelector) {
      const frameId = window.requestAnimationFrame(() => setTargetRect(null));
      return () => window.cancelAnimationFrame(frameId);
    }

    const updateRect = () => {
      const el = document.querySelector(currentStep.targetSelector!);
      if (!el) {
        setTargetRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: Math.max(4, rect.top - 4),
        left: Math.max(4, rect.left - 4),
        width: Math.min(window.innerWidth - 8, rect.width + 8),
        height: Math.min(window.innerHeight - 8, rect.height + 8),
      });
    };

    const frameId = window.requestAnimationFrame(updateRect);
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [open, currentStep]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismissGuide();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function dismissGuide() {
    setOpen(false);
    setSeenMap((prev) => ({ ...prev, [guide.key]: true }));
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage errors.
    }
  }

  function handleNext() {
    if (stepIndex < guide.steps.length - 1) {
      setStepIndex((prev) => prev + 1);
    } else {
      dismissGuide();
    }
  }

  const isLastStep = stepIndex >= guide.steps.length - 1;

  return (
    <>
      <Tooltip label={`How to use ${guide.pageName}`}>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Open page guide"
          onClick={() => {
            setStepIndex(0);
            setOpen((prev) => !prev);
          }}
          className="relative h-9 gap-1.5 rounded-lg px-2.5 text-xs font-medium text-text-secondary hover:text-foreground"
        >
          <Icon name="info" size={16} />
          <span className="hidden sm:inline">Guide</span>
          {!hasSeen && (
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-danger"
            />
          )}
        </Button>
      </Tooltip>

      {open && (
        <>
          {targetRect && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-40 rounded-xl border-2 border-accent transition-all duration-200"
              style={{
                top: targetRect.top,
                left: targetRect.left,
                width: targetRect.width,
                height: targetRect.height,
              }}
            />
          )}

          <div
            role="dialog"
            aria-modal="false"
            aria-label={`${guide.pageName} Guide`}
            className="fixed bottom-5 right-5 z-50 w-[min(92vw,360px)] rounded-[12px] border border-border-strong bg-surface-elevated p-4 text-foreground shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                  <Icon name={currentStep.icon} size={16} />
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                    {guide.pageName} Guide
                  </p>
                  <h3 className="text-sm font-semibold text-foreground">
                    {currentStep.title}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close guide"
                onClick={dismissGuide}
                className="rounded-md p-1 text-muted transition hover:bg-surface-muted hover:text-foreground"
              >
                <Icon name="x" size={15} />
              </button>
            </div>

            <p className="mt-2.5 text-xs leading-5 text-text-secondary">
              {currentStep.description}
            </p>

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-muted">
                {stepIndex + 1}/{guide.steps.length}
              </span>

              <div className="flex items-center gap-2">
                {stepIndex > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  >
                    Back
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={dismissGuide}>
                    Skip
                  </Button>
                )}

                <Button variant="primary" size="sm" onClick={handleNext}>
                  {isLastStep
                    ? guide.steps.length === 1
                      ? "Got it"
                      : "Done"
                    : "Next"}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
