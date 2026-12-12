"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function LazySection({
  children,
  fallbackHeight = "h-48",
}: {
  children: ReactNode;
  fallbackHeight?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight + 450) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "450px 0px" },
    );
    observer.observe(node);

    // Safety fallback so nested scroll containers never leave content stuck on skeleton.
    const safetyTimer = window.setTimeout(() => {
      setVisible(true);
      observer.disconnect();
    }, 900);

    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, [visible]);

  return (
    <div ref={ref}>
      {visible ? (
        children
      ) : (
        <div
          aria-hidden="true"
          className={`${fallbackHeight} w-full animate-pulse rounded-2xl border border-border bg-surface-solid`}
        />
      )}
    </div>
  );
}
