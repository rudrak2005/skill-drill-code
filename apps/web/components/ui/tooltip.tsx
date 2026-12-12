"use client";

import { useId, useRef, useState, type ReactNode } from "react";

export function Tooltip({
  label,
  side = "auto",
  children,
}: {
  label: string;
  side?: "auto" | "left" | "right" | "bottom";
  children: ReactNode;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    placement: "left" | "right" | "bottom";
  } | null>(null);

  function showTooltip() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    let placement: "left" | "right" | "bottom" = "left";
    if (side !== "auto") {
      placement = side;
    } else if (rect.top < 80) {
      placement = "bottom";
    } else if (rect.left < 180) {
      placement = "right";
    } else {
      placement = "left";
    }

    if (placement === "left") {
      setPos({
        top: rect.top + rect.height / 2,
        left: rect.left - 8,
        placement,
      });
    } else if (placement === "right") {
      setPos({
        top: rect.top + rect.height / 2,
        left: rect.right + 8,
        placement,
      });
    } else {
      setPos({
        top: rect.bottom + 8,
        left: rect.left + rect.width / 2,
        placement,
      });
    }
  }

  function hideTooltip() {
    setPos(null);
  }

  return (
    <span
      ref={triggerRef}
      className="relative inline-flex"
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      onFocus={showTooltip}
      onBlur={hideTooltip}
      onPointerDown={hideTooltip}
      onClick={hideTooltip}
    >
      <span aria-describedby={id} className="inline-flex">
        {children}
      </span>

      {pos && (
        <span
          id={id}
          role="tooltip"
          style={{
            top: pos.top,
            left: pos.left,
            transform:
              pos.placement === "left"
                ? "translate(-100%, -50%)"
                : pos.placement === "right"
                  ? "translate(0, -50%)"
                  : "translate(-50%, 0)",
          }}
          className="pointer-events-none fixed z-[120] w-max max-w-56 rounded-lg border border-border-strong bg-surface-elevated px-2.5 py-1.5 text-xs font-medium leading-4 text-foreground shadow-md"
        >
          {pos.placement === "bottom" || pos.placement === "left" || pos.placement === "right"
            ? label
            : label}
        </span>
      )}
    </span>
  );
}
