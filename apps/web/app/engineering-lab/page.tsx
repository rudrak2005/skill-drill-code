"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChallengeLibraryBoard,
  type LibraryChallengeItem,
} from "../../components/practice/challenge-library-board";
import { PaginationControls } from "../../components/ui/pagination-controls";
import {
  listEngineeringChallenges,
  type EngineeringChallengeSummary,
} from "../../lib/engineering-api";

const PAGE_SIZE = 24;

function formatTopicLabel(category: string): string {
  return category
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function EngineeringLabPage() {
  const router = useRouter();
  const [challenges, setChallenges] = useState<EngineeringChallengeSummary[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef<Map<number, { items: EngineeringChallengeSummary[]; total: number }>>(
    new Map(),
  );

  useEffect(() => {
    let cancelled = false;
    const cached = cacheRef.current.get(page);
    if (cached) {
      setChallenges(cached.items);
      setTotal(cached.total);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    const req = cached
      ? Promise.resolve(cached)
      : listEngineeringChallenges({ page, limit: PAGE_SIZE });

    req
      .then((res) => {
        if (cancelled) return;
        cacheRef.current.set(page, { items: res.items, total: res.total });
        setChallenges(res.items);
        setTotal(res.total);

        const totalPages = Math.max(1, Math.ceil(res.total / PAGE_SIZE));
        if (page + 1 <= totalPages && !cacheRef.current.has(page + 1)) {
          void listEngineeringChallenges({ page: page + 1, limit: PAGE_SIZE })
            .then((next) => {
              if (!cancelled) {
                cacheRef.current.set(page + 1, { items: next.items, total: next.total });
              }
            })
            .catch(() => undefined);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load Engineering Lab challenges.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page]);

  const libraryItems: LibraryChallengeItem[] = useMemo(
    () =>
      challenges.map((ch, index) => ({
        id: ch.slug,
        code: `ENG-${String((page - 1) * PAGE_SIZE + index + 1).padStart(2, "0")}`,
        title: ch.title,
        topic: formatTopicLabel(ch.category),
        difficulty: ch.difficulty,
        summary: ch.description,
      })),
    [challenges, page],
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-solid px-4 py-3">
        <div className="text-xs font-medium text-muted">
          Practice Real Engineering · Multi-file IDE · Project Interviews · System Design
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/engineering-lab/interviews"
            className="rounded-xl border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent"
          >
            Project Interviews
          </Link>
          <Link
            href="/engineering-lab/system-design"
            className="rounded-xl border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent"
          >
            System Design Lab
          </Link>
          <Link
            href="/engineering-lab/submissions"
            className="rounded-xl border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent"
          >
            My Submissions
          </Link>
          <Link
            href="/engineering-lab/analytics"
            className="rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
          >
            Skill Profile &amp; Analytics
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-2xl border border-border bg-surface-solid"
            />
          ))}
        </div>
      ) : (
        <ChallengeLibraryBoard
          trackLabel="Engineering Lab"
          heading="Real-World Software Engineering Practice"
          subtitle="Debug production issues, fix security vulnerabilities, optimize slow endpoints, refactor legacy modules, and build interview readiness."
          items={libraryItems}
          totalCount={total}
          actionLabel="Open Challenge"
          onSelectChallenge={(item) => {
            router.push(`/engineering-lab/challenges/${encodeURIComponent(item.id)}`);
          }}
        />
      )}

      <PaginationControls
        page={page}
        totalPages={totalPages}
        totalItems={total}
        pageSize={PAGE_SIZE}
        loading={loading}
        onPageChange={(next) => {
          setPage(next);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
